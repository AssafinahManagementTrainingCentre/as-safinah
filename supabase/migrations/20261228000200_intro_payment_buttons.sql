begin;
alter table public.telegram_payment_drafts add column intro_currency text check (intro_currency in ('USD','SYP'));

create or replace function public.telegram_payment_step(
  p_telegram_user_id bigint, p_step text, p_reference text default null,
  p_draft_id uuid default null, p_amount_minor bigint default null,
  p_transaction_reference text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  draft public.telegram_payment_drafts%rowtype;
  application public.applications%rowtype;
  result text;
begin
  select id into actor from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active and can_confirm_payments for share;
  if not found then return jsonb_build_object('status', 'forbidden'); end if;

  if p_step in ('open','open_intro') then
    select * into application from public.applications where reference_code = p_reference;
    if not found then return jsonb_build_object('status', 'not_found'); end if;
  else
    select * into draft from public.telegram_payment_drafts
      where operator_id = actor and id = p_draft_id and expires_at > now() for update;
    if not found then return jsonb_build_object('status', 'expired'); end if;
    select * into application from public.applications where id = draft.application_id;

    if draft.confirmed then
      return jsonb_build_object('status', 'already_confirmed', 'reference', application.reference_code);
    end if;
  end if;

  if p_step = 'open_intro' and (application.programme_id not like 'management-intro-%' or application.payment_method is distinct from 'sham-cash') then
    return jsonb_build_object('status','not_sham_cash','reference',application.reference_code);
  end if;
  if p_step = 'open' and application.programme_id like 'management-intro-%' then
    return jsonb_build_object('status','not_ready','reference',application.reference_code);
  end if;
  if application.decision_status <> 'approved' or application.expected_amount_minor is null
    or application.expected_currency <> (case when application.programme_id like 'management-intro-%' then 'USD' else 'SYP' end) then
    return jsonb_build_object('status', 'not_ready', 'reference', application.reference_code);
  end if;

  if p_step = 'confirm' and draft.amount_minor is not null then
    if draft.intro_currency is not null then
      result := public.confirm_intro_payment(p_telegram_user_id, application.reference_code,
        draft.amount_minor, draft.intro_currency, draft.transaction_reference, 'sham_cash');
    else
      result := public.confirm_sham_cash_payment(p_telegram_user_id, application.reference_code,
      draft.amount_minor, 'SYP', draft.transaction_reference);
    end if;
    if result in ('confirmed', 'already_confirmed') then
      update public.telegram_payment_drafts set confirmed = true, amount_minor = null, transaction_reference = null
        where operator_id = actor;
    end if;
    return jsonb_build_object('status', result, 'reference', application.reference_code);
  end if;

  if exists (select 1 from public.payments where application_id = application.id and status = 'paid') then
    return jsonb_build_object('status', 'already_paid', 'reference', application.reference_code);
  end if;

  if p_step = 'open_intro' and (application.intro_hold_expires_at is null or application.intro_hold_expires_at <= now()) then
    return jsonb_build_object('status','booking_expired','reference',application.reference_code);
  end if;
  if p_step in ('open','open_intro') then
    insert into public.telegram_payment_drafts (operator_id, id, application_id, expires_at)
    values (actor, gen_random_uuid(), application.id, now() + interval '15 minutes')
    on conflict (operator_id) do update set id = excluded.id, application_id = excluded.application_id,
      intro_currency = null, expires_at = excluded.expires_at, amount_minor = null, transaction_reference = null, confirmed = false
    returning * into draft;
    return jsonb_build_object('status', 'collect', 'intro', p_step = 'open_intro', 'draftId', draft.id, 'reference', application.reference_code);
  end if;

  if p_step not in ('review','review_usd','review_syp') or p_step is null
    or (application.programme_id like 'management-intro-%') <> (p_step in ('review_usd','review_syp')) or p_amount_minor is null or p_amount_minor <= 0
    or p_transaction_reference is null or p_transaction_reference !~ '^[!-~]{1,120}$' then
    return jsonb_build_object('status', 'invalid_details', 'reference', application.reference_code);
  end if;
  if p_step <> 'review_syp' and p_amount_minor <> application.expected_amount_minor then
    return jsonb_build_object('status', 'quote_mismatch', 'reference', application.reference_code);
  end if;
  if exists (select 1 from public.payments where method = 'sham_cash' and
      status in ('paid', 'refunded', 'reversed') and lower(transaction_reference) = lower(p_transaction_reference)) then
    return jsonb_build_object('status', 'duplicate_transfer', 'reference', application.reference_code);
  end if;
  if draft.amount_minor is not null and (draft.amount_minor, draft.transaction_reference, draft.intro_currency)
      is distinct from (p_amount_minor, p_transaction_reference, case when p_step = 'review_usd' then 'USD' when p_step = 'review_syp' then 'SYP' end) then
    return jsonb_build_object('status', 'review_locked', 'reference', application.reference_code);
  end if;

  update public.telegram_payment_drafts set intro_currency = case when p_step = 'review_usd' then 'USD' when p_step = 'review_syp' then 'SYP' end,
    amount_minor = p_amount_minor, transaction_reference = p_transaction_reference
    where operator_id = actor and draft.amount_minor is null;
  return jsonb_build_object('status', 'review', 'reference', application.reference_code, 'draftId', draft.id,
    'currency', case when p_step = 'review_usd' then 'USD' else 'SYP' end, 'amountMinor', p_amount_minor, 'transaction', p_transaction_reference);
end;
$$;

revoke all on function public.telegram_payment_step(bigint, text, text, uuid, bigint, text)
  from public, anon, authenticated, service_role;
grant execute on function public.telegram_payment_step(bigint, text, text, uuid, bigint, text) to service_role;


commit;

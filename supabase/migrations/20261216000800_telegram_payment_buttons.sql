create table public.telegram_payment_drafts (
  operator_id uuid primary key references public.admin_memberships(id) on delete cascade,
  id uuid not null unique,
  application_id uuid not null references public.applications(id) on delete cascade,
  expires_at timestamptz not null,
  amount_minor bigint,
  transaction_reference text,
  confirmed boolean not null default false
);

alter table public.telegram_payment_drafts enable row level security;
revoke all on public.telegram_payment_drafts from public, anon, authenticated, service_role;

create function public.telegram_payment_step(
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

  if p_step = 'open' then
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

  if application.decision_status <> 'approved' or application.expected_amount_minor is null
    or application.expected_currency <> 'SYP' then
    return jsonb_build_object('status', 'not_ready', 'reference', application.reference_code);
  end if;

  if p_step = 'confirm' and draft.amount_minor is not null then
    result := public.confirm_sham_cash_payment(p_telegram_user_id, application.reference_code,
      draft.amount_minor, 'SYP', draft.transaction_reference);
    if result in ('confirmed', 'already_confirmed') then
      update public.telegram_payment_drafts set confirmed = true, amount_minor = null, transaction_reference = null
        where operator_id = actor;
    end if;
    return jsonb_build_object('status', result, 'reference', application.reference_code);
  end if;

  if exists (select 1 from public.payments where application_id = application.id and status = 'paid') then
    return jsonb_build_object('status', 'already_paid', 'reference', application.reference_code);
  end if;

  if p_step = 'open' then
    insert into public.telegram_payment_drafts (operator_id, id, application_id, expires_at)
    values (actor, gen_random_uuid(), application.id, now() + interval '15 minutes')
    on conflict (operator_id) do update set id = excluded.id, application_id = excluded.application_id,
      expires_at = excluded.expires_at, amount_minor = null, transaction_reference = null, confirmed = false
    returning * into draft;
    return jsonb_build_object('status', 'collect', 'draftId', draft.id, 'reference', application.reference_code);
  end if;

  if p_step is distinct from 'review' or p_amount_minor is null or p_amount_minor <= 0
    or p_transaction_reference is null or p_transaction_reference !~ '^[!-~]{1,120}$' then
    return jsonb_build_object('status', 'invalid_details', 'reference', application.reference_code);
  end if;
  if p_amount_minor <> application.expected_amount_minor then
    return jsonb_build_object('status', 'quote_mismatch', 'reference', application.reference_code);
  end if;
  if exists (select 1 from public.payments where method = 'sham_cash' and
      status in ('paid', 'refunded', 'reversed') and lower(transaction_reference) = lower(p_transaction_reference)) then
    return jsonb_build_object('status', 'duplicate_transfer', 'reference', application.reference_code);
  end if;
  if draft.amount_minor is not null and (draft.amount_minor, draft.transaction_reference)
      is distinct from (p_amount_minor, p_transaction_reference) then
    return jsonb_build_object('status', 'review_locked', 'reference', application.reference_code);
  end if;

  update public.telegram_payment_drafts set amount_minor = p_amount_minor, transaction_reference = p_transaction_reference
    where operator_id = actor and draft.amount_minor is null;
  return jsonb_build_object('status', 'review', 'reference', application.reference_code, 'draftId', draft.id,
    'amountMinor', p_amount_minor, 'transaction', p_transaction_reference);
end;
$$;

revoke all on function public.telegram_payment_step(bigint, text, text, uuid, bigint, text)
  from public, anon, authenticated, service_role;
grant execute on function public.telegram_payment_step(bigint, text, text, uuid, bigint, text) to service_role;

create function public.claim_application_deliveries_with_payment_buttons()
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz, reference_code text, payment_available boolean
)
language sql security definer set search_path = ''
as $$
  select d.*, (a.expected_amount_minor is not null and a.expected_currency = 'SYP'
    and a.decision_status = 'approved' and not exists (
      select 1 from public.payments p where p.application_id = a.id and p.status = 'paid'
    ))
  from public.claim_application_deliveries_with_payments() d
  join public.applications a on a.id = d.application_id;
$$;

revoke all on function public.claim_application_deliveries_with_payment_buttons()
  from public, anon, authenticated, service_role;
grant execute on function public.claim_application_deliveries_with_payment_buttons() to service_role;

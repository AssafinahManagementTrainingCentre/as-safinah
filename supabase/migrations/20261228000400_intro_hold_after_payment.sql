begin;
-- Approval checks availability. Only a confirmed payment starts the 72-hour period.
alter table public.applications drop constraint intro_hold_period_check;
alter table public.applications add constraint intro_hold_period_check check (
  intro_hold_expires_at is null or (intro_approved_at is not null and intro_hold_expires_at > intro_approved_at)
);

create or replace function public.course_seats_taken(p_course_id text) returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.applications a
  where a.programme_id = p_course_id and a.decision_status = 'approved' and not a.waitlisted
    and exists (select 1 from public.payments p where p.application_id = a.id and p.status = 'paid');
$$;

create or replace function public.approve_intro_place(p_telegram_user_id bigint, p_reference text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  booking public.applications%rowtype;
  session public.course_sessions%rowtype;
begin
  select id into actor from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active and can_confirm_payments;
  if actor is null then return 'forbidden'; end if;
  if p_reference is null or p_reference !~ '^AS-[0-9]{4,19}$' then return 'invalid'; end if;
  select * into booking from public.applications where reference_code = p_reference for update;
  if not found then return 'not_found'; end if;
  if booking.programme_id not in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm') then return 'not_required'; end if;
  if booking.decision_status = 'approved' then return 'already_approved'; end if;
  if booking.decision_status <> 'pending' then return 'not_ready'; end if;
  select * into session from public.course_sessions
    where course_id = booking.programme_id for update;
  if not found or session.starts_at <= now() then return 'not_ready'; end if;
  if public.course_seats_taken(booking.programme_id) >= session.seat_limit then return 'full'; end if;
  update public.applications set decision_status = 'approved', waitlisted = false,
    expected_amount_minor = (select price_minor from public.courses where id = booking.programme_id),
    expected_currency = (select currency from public.courses where id = booking.programme_id),
    intro_approved_at = now(), intro_hold_expires_at = null
    where id = booking.id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (actor, 'intro.place_approved', 'application', booking.id,
      jsonb_build_object('reference', p_reference, 'group', booking.programme_id));
  return 'approved';
end;
$$;

create or replace function public.confirm_intro_payment(
  p_telegram_user_id bigint, p_reference text, p_amount_minor bigint,
  p_currency text, p_transaction_reference text, p_method text
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  application public.applications%rowtype;
  payment public.payments%rowtype;
  failed_constraint text;
begin
  select id into actor from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active and can_confirm_payments for share;
  if actor is null then return 'forbidden'; end if;
  if p_reference is null or p_reference !~ '^AS-[0-9]{4,19}$'
    or p_amount_minor is null or p_amount_minor <= 0
    or p_currency is null or p_currency !~ '^[A-Z]{3}$'
    or p_method is null or p_method not in ('cash', 'sham_cash')
    or p_transaction_reference is null or p_transaction_reference !~ '^[!-~]{1,120}$'
  then return 'invalid'; end if;
  select * into application from public.applications where reference_code = p_reference for update;
  if not found then return 'not_found'; end if;
  if application.decision_status <> 'approved' or application.expected_amount_minor is null then
    return 'not_ready';
  end if;
  if application.programme_id not in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm') then return 'not_required'; end if;
  select * into payment from public.payments where application_id = application.id and status = 'paid';
  if found then
    if payment.method = p_method and lower(payment.transaction_reference) = lower(p_transaction_reference)
      and coalesce(payment.received_amount_minor, payment.amount_minor) = p_amount_minor
      and coalesce(payment.received_currency, payment.currency) = p_currency then
      return 'already_confirmed';
    end if;
    return 'already_paid';
  end if;
  perform 1 from public.course_sessions where course_id = application.programme_id and starts_at > now() for update;
  if not found then return 'booking_expired'; end if;
  if public.course_seats_taken(application.programme_id) >=
    (select seat_limit from public.course_sessions where course_id = application.programme_id) then
    return 'full';
  end if;
  if application.expected_currency = 'USD' then
    if p_currency not in ('USD', 'SYP') then return 'quote_mismatch'; end if;
    if p_currency = 'USD' and p_amount_minor <> application.expected_amount_minor then
      return 'quote_mismatch';
    end if;
  elsif (application.expected_amount_minor, application.expected_currency)
      is distinct from (p_amount_minor, p_currency) then
    return 'quote_mismatch';
  end if;
  begin
    insert into public.payments (
      application_id, method, status, amount_minor, currency,
      received_amount_minor, received_currency,
      transaction_reference, confirmed_by, confirmed_at
    ) values (
      application.id, p_method, 'paid', application.expected_amount_minor,
      application.expected_currency, p_amount_minor, p_currency,
      p_transaction_reference, actor, now()
    ) returning * into payment;
  exception when unique_violation then
    get stacked diagnostics failed_constraint = CONSTRAINT_NAME;
    if failed_constraint in ('payments_sham_cash_reference_idx', 'payments_cash_receipt_idx')
      then return 'duplicate_transfer'; end if;
    if failed_constraint = 'payments_one_paid_per_application_idx' then return 'already_paid'; end if;
    raise;
  end;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (actor, 'payment.confirmed', 'payment', payment.id,
    jsonb_build_object('reference', p_reference, 'received_amount_minor', p_amount_minor,
      'received_currency', p_currency, 'method', p_method));
  return 'confirmed';
end;
$$;


-- Serialize payments per group and check availability at payment, not just approval.
create or replace function public.check_intro_payment_deadline() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  booking public.applications%rowtype;
  session public.course_sessions%rowtype;
begin
  select * into booking from public.applications where id = new.application_id;
  if booking.programme_id not like 'management-intro-%' then return new; end if;
  select * into session from public.course_sessions where course_id = booking.programme_id for update;
  if not found or session.starts_at <= now() or booking.decision_status <> 'approved'
    or booking.waitlisted or new.confirmed_at is null then
    raise exception 'This booking cannot be confirmed' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and old.status = 'paid' then return new; end if;
  if public.course_seats_taken(booking.programme_id) >= session.seat_limit then
    raise exception 'The group is full' using errcode = '22023';
  end if;
  update public.applications set intro_hold_expires_at = new.confirmed_at + interval '72 hours'
    where id = booking.id and intro_approved_at is not null;
  return new;
end;
$$;
drop trigger if exists check_intro_payment_deadline on public.payments;
create trigger check_intro_payment_deadline before insert or update of status on public.payments
  for each row when (new.status = 'paid') execute function public.check_intro_payment_deadline();
revoke all on function public.check_intro_payment_deadline() from public, anon, authenticated, service_role;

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
    return jsonb_build_object('status', result, 'reference', application.reference_code, 'intro', draft.intro_currency is not null);
  end if;

  if exists (select 1 from public.payments where application_id = application.id and status = 'paid') then
    return jsonb_build_object('status', 'already_paid', 'reference', application.reference_code);
  end if;

  if p_step = 'open_intro' and not exists (select 1 from public.course_sessions where course_id = application.programme_id and starts_at > now()) then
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


create or replace function public.telegram_intro_booking(
  p_telegram_user_id bigint, p_reference text, p_action text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  booking public.applications%rowtype;
  receipt text;
  result text;
  paid_at timestamptz;
  class_at timestamptz;
begin
  if not exists (select 1 from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active and can_confirm_payments) then
    return jsonb_build_object('status','forbidden');
  end if;
  select * into booking from public.applications where reference_code = p_reference for update;
  if not found then return jsonb_build_object('status','not_found'); end if;
  if booking.programme_id not in ('management-intro-am','management-intro-pm',
    'management-intro-male-am','management-intro-male-pm','management-intro-female-am','management-intro-female-pm') then
    return jsonb_build_object('status','not_required');
  end if;
  if booking.decision_status <> 'approved' or booking.expected_currency is distinct from 'USD'
    or booking.expected_amount_minor is distinct from 1000 then
    return jsonb_build_object('status','not_ready');
  end if;
  if booking.payment_method is null or booking.payment_method not in ('cash','sham-cash') then
    return jsonb_build_object('status','not_ready');
  end if;
  receipt := 'CASH-' || booking.reference_code;
  select starts_at into class_at from public.course_sessions where course_id = booking.programme_id;
  select confirmed_at into paid_at from public.payments where application_id = booking.id and status = 'paid';
  if found then
    if p_action = 'confirmation' then
      return jsonb_build_object('status','paid',
        'until',to_char((paid_at + interval '72 hours') at time zone 'Asia/Damascus','YYYY-MM-DD HH24:MI'),
        'classTime',to_char(class_at at time zone 'Asia/Damascus','YYYY-MM-DD HH24:MI'));
    end if;
    if exists (select 1 from public.payments where application_id = booking.id and status = 'paid'
      and method = 'cash' and transaction_reference = receipt) then
      return jsonb_build_object('status','already_confirmed','receipt',receipt);
    end if;
    return jsonb_build_object('status','already_paid');
  end if;
  if class_at is null or class_at <= now() then
    return jsonb_build_object('status','booking_expired');
  end if;
  if p_action = 'menu' then
    return jsonb_build_object('status','ready','method',booking.payment_method,
      'classTime',to_char(class_at at time zone 'Asia/Damascus','YYYY-MM-DD HH24:MI'));
  end if;
  if booking.payment_method <> 'cash' then return jsonb_build_object('status','not_cash'); end if;
  if p_action = 'preview' then
    return jsonb_build_object('status','preview','receipt',receipt);
  end if;
  if p_action = 'confirm' then
    result := public.confirm_intro_payment(p_telegram_user_id, booking.reference_code, 1000, 'USD', receipt, 'cash');
    return jsonb_build_object('status',result,'receipt',receipt);
  end if;
  return jsonb_build_object('status','invalid');
end;
$$;

update public.applications a set intro_hold_expires_at = (
  select p.confirmed_at + interval '72 hours' from public.payments p
  where p.application_id = a.id and p.status = 'paid'
)
where a.programme_id like 'management-intro-%' and a.intro_approved_at is not null
  and (a.intro_hold_expires_at is not null or exists (
    select 1 from public.payments p where p.application_id = a.id and p.status = 'paid'
  ));
commit;

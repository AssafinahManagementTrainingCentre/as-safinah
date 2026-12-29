insert into public.courses (id,title,price_minor,currency,accepts_payments) values
  ('management-intro-male-am', 'Introduction to Management (Men, morning)', 1000, 'USD', true),
  ('management-intro-male-pm', 'Introduction to Management (Men, afternoon)', 1000, 'USD', true),
  ('management-intro-female-am', 'Introduction to Management (Women, morning)', 1000, 'USD', true),
  ('management-intro-female-pm', 'Introduction to Management (Women, afternoon)', 1000, 'USD', true);

insert into public.course_sessions (course_id,starts_at,ends_at,venue,seat_limit,hold_hours) values
  ('management-intro-male-am', '2027-01-23 09:00+03', '2027-01-23 11:30+03', 'As Safinah Centre, Aqrabat', 15, 72),
  ('management-intro-male-pm', '2027-01-23 13:30+03', '2027-01-23 16:00+03', 'As Safinah Centre, Aqrabat', 15, 72),
  ('management-intro-female-am', '2027-01-24 09:00+03', '2027-01-24 11:30+03', 'As Safinah Centre, Aqrabat', 15, 72),
  ('management-intro-female-pm', '2027-01-24 13:30+03', '2027-01-24 16:00+03', 'As Safinah Centre, Aqrabat', 15, 72);

create or replace function public.prepare_intro_booking() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.programme_id in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm') then
    new.decision_status := 'pending';
  end if;
  return new;
end;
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
    intro_approved_at = now(), intro_hold_expires_at = now() + make_interval(hours => session.hold_hours)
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
  if application.programme_id in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm')
      and coalesce(application.intro_hold_expires_at, application.created_at + interval '72 hours') <= now()
  then return 'booking_expired'; end if;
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

create or replace function public.check_intro_payment_deadline() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.applications a where a.id = new.application_id
      and a.programme_id in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm')
      and (a.intro_hold_expires_at is null or a.intro_hold_expires_at <= now()
        or new.received_amount_minor is null or new.received_currency is null)
  ) then
    raise exception 'Use the one-day booking payment command during the active hold' using errcode = '22023';
  end if;
  return new;
end;
$$;

create or replace function public.grant_paid_course_access(p_application_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  application public.applications%rowtype;
  paid_id uuid;
  granted_id uuid;
begin
  select * into application from public.applications where id = p_application_id for update;
  if not found or application.user_id is null or application.decision_status <> 'approved' then return; end if;
  if application.programme_id in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm') then return; end if;
  if not exists (
    select 1 from auth.users u where u.id = application.user_id
      and u.email_confirmed_at is not null and lower(btrim(u.email)) = application.email
  ) then return; end if;
  select id into paid_id from public.payments where application_id = application.id and status = 'paid';
  if not found then return; end if;
  insert into public.enrollments (application_id, payment_id, user_id, course_id, status, granted_at)
  values (application.id, paid_id, application.user_id, application.programme_id, 'active', now())
  on conflict (user_id, course_id) do update
    set application_id = excluded.application_id, payment_id = excluded.payment_id,
        status = 'active', granted_at = excluded.granted_at, expires_at = null, revoked_at = null
    where public.enrollments.status = 'locked'
  returning id into granted_id;
  if granted_id is not null then
    insert into public.audit_logs (action, entity_type, entity_id, metadata)
    values ('course.access_granted', 'enrollment', granted_id,
      jsonb_build_object('application_id', application.id, 'payment_id', paid_id));
  end if;
end;
$$;

create or replace function public.submit_intro_ticket(
  p_full_name text, p_email text, p_programme_id text, p_message text, p_challenge_hash text,
  p_funding_route text, p_organisation_name text, p_billing_contact text, p_billing_email text,
  p_billing_reference text, p_sponsorship_requested boolean, p_payment_method text, p_payment_note text,
  p_lang text, p_phone text, p_location text, p_telegram_contact text,
  p_gender text, p_age bigint
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved jsonb;
begin
  if p_programme_id is null or p_programme_id not in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm')
     or p_gender is null or p_gender not in ('male', 'female')
     or (p_programme_id in ('management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm') and p_programme_id not like 'management-intro-' || p_gender || '-%')
     or p_age is null or p_age < 18 then
    raise exception 'Invalid booking details' using errcode = '22023';
  end if;
  saved := public.submit_verified_enrolment_with_contacts(
    p_full_name, p_email, p_programme_id, p_message, p_challenge_hash,
    p_funding_route, p_organisation_name, p_billing_contact, p_billing_email,
    p_billing_reference, p_sponsorship_requested, p_payment_method, p_payment_note,
    p_lang, p_phone, p_location, p_telegram_contact
  );
  if saved is null then return null; end if;
  update public.applications set gender = p_gender, age = p_age
    where id = (saved ->> 'id')::uuid;
  return saved;
end;
$$;

create or replace function public.claim_application_deliveries_with_payment_buttons()
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz, reference_code text,
  payment_available boolean, phone text, telegram_contact text, message text,
  place_approval_required boolean,
  location text, payment_method text, lang text, consent_at timestamptz,
  waitlisted boolean, session_starts_at timestamptz, gender text, age bigint
)
language sql security definer set search_path = ''
as $$
  select d.*, (a.expected_amount_minor is not null
    and a.expected_currency = 'SYP' and a.decision_status = 'approved'
    and not exists (select 1 from public.payments p
      where p.application_id = a.id and p.status = 'paid')),
    a.phone, a.telegram_contact, a.message,
    (a.programme_id in ('management-intro-am', 'management-intro-pm', 'management-intro-male-am', 'management-intro-male-pm', 'management-intro-female-am', 'management-intro-female-pm')
      and a.decision_status = 'pending'),
    a.location, a.payment_method, a.lang, a.consent_at, a.waitlisted,
    s.starts_at, a.gender, a.age
  from public.claim_application_deliveries_with_payments() d
  join public.applications a on a.id = d.application_id
  left join public.course_sessions s on s.course_id = a.programme_id;
$$;

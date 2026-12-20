-- Development-only upgrade for the existing fkatwqlbggeyxyupnixq schema.
-- Apply only after confirming the Development tables. Never run this alongside
-- the canonical supabase/migrations set or in the centre's project.
-- Existing applications, prices, deliveries, and course access are preserved.

begin;

do $$
begin
  if to_regclass('public.applications') is null or
     to_regclass('public.courses') is null or
     to_regclass('public.application_deliveries') is null or
     to_regclass('public.enrollments') is null or
     to_regclass('public.contacts') is not null or
     to_regclass('public.reply_queue') is not null or
     to_regclass('public.enrolments') is not null or
     to_regprocedure('public.record_application_with_reference(text,text,text,text,text)') is null then
    raise exception 'This upgrade requires the existing Development intake schema';
  end if;
end;
$$;

alter table public.applications
  add column if not exists funding_route text,
  add column if not exists organisation_name text,
  add column if not exists billing_contact text,
  add column if not exists billing_email text,
  add column if not exists billing_reference text,
  add column if not exists sponsorship_requested boolean not null default false,
  add column if not exists payment_method text,
  add column if not exists payment_note text,
  add column if not exists lang text,
  add column if not exists phone text,
  add column if not exists location text;

alter table public.applications
  add constraint development_intake_details_check check (
    (funding_route is null or funding_route in ('organisation', 'self'))
    and (funding_route is distinct from 'organisation'
      or (organisation_name is not null and billing_contact is not null and billing_email is not null and payment_method is null))
    and (funding_route is distinct from 'self'
      or (payment_method in ('bank-transfer', 'cash', 'card-at-centre', 'other', 'sham-cash')
        and organisation_name is null and billing_contact is null and billing_email is null and billing_reference is null))
    and (lang is null or lang in ('en', 'ar', 'tr', 'ru'))
    and (phone is null or char_length(phone) <= 40)
    and (location is null or char_length(location) <= 120)
    and (organisation_name is null or char_length(organisation_name) between 1 and 160)
    and (billing_contact is null or char_length(billing_contact) between 1 and 120)
    and (billing_email is null or (char_length(billing_email) between 3 and 254 and billing_email = lower(btrim(billing_email))))
    and (billing_reference is null or char_length(billing_reference) between 1 and 80)
    and (payment_note is null or char_length(payment_note) <= 500)
  );

create function public.submit_verified_enrolment(
  p_full_name text, p_email text, p_programme_id text, p_message text, p_challenge_hash text,
  p_funding_route text, p_organisation_name text, p_billing_contact text, p_billing_email text,
  p_billing_reference text, p_sponsorship_requested boolean, p_payment_method text, p_payment_note text,
  p_lang text, p_phone text, p_location text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved jsonb;
  clean_email text := lower(btrim(p_email));
  clean_organisation text := nullif(btrim(p_organisation_name), '');
  clean_billing_contact text := nullif(btrim(p_billing_contact), '');
  clean_billing_email text := nullif(lower(btrim(p_billing_email)), '');
  clean_billing_reference text := nullif(btrim(p_billing_reference), '');
  clean_phone text := nullif(btrim(p_phone), '');
  clean_location text := nullif(btrim(p_location), '');
begin
  if p_funding_route is null or p_funding_route not in ('organisation', 'self') or
     p_lang is null or p_lang not in ('en', 'ar', 'tr', 'ru')
     or p_sponsorship_requested is null or
     (p_funding_route = 'organisation' and
       (clean_organisation is null or clean_billing_contact is null or clean_billing_email is null or p_payment_method is not null))
     or (p_funding_route = 'self' and
       (p_payment_method is null or p_payment_method not in ('bank-transfer', 'cash', 'card-at-centre', 'other', 'sham-cash')
        or clean_organisation is not null or clean_billing_contact is not null or
        clean_billing_email is not null or clean_billing_reference is not null)) then
    raise exception 'Invalid application details' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('verified-enrolment:site', 0));
  if (select count(*) from public.applications where created_at >= now() - interval '1 hour') >= 30 then
    return null;
  end if;

  saved := public.record_application_with_reference(
    p_full_name, clean_email, p_programme_id, p_message, p_challenge_hash
  );
  if saved is null then
    return null;
  end if;

  update public.applications a set
    funding_route = p_funding_route,
    organisation_name = clean_organisation,
    billing_contact = clean_billing_contact,
    billing_email = clean_billing_email,
    billing_reference = clean_billing_reference,
    sponsorship_requested = p_sponsorship_requested,
    payment_method = p_payment_method,
    payment_note = nullif(btrim(p_payment_note), ''),
    lang = p_lang,
    phone = clean_phone,
    location = clean_location
  where a.id = (saved ->> 'id')::uuid
  returning jsonb_build_object(
    'id', a.id,
    'reference', a.reference_code,
    'payment_quote', case when a.payment_method = 'sham-cash' and
      a.decision_status = 'approved' and a.expected_amount_minor is not null and
      not a.sponsorship_requested
      then jsonb_build_object('amountMinor', a.expected_amount_minor::text, 'currency', a.expected_currency)
    end
  ) into saved;
  return saved;
end;
$$;

revoke all on function public.submit_verified_enrolment(
  text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.submit_verified_enrolment(
  text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text
) to service_role;

commit;

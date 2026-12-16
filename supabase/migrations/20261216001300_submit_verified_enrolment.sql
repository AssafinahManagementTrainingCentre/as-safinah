-- Retain the funding details collected by the client and keep the quote on the
-- same application. Only the Turnstile-verifying Edge Function can call this RPC.
alter table public.applications
  drop constraint applications_payment_method_check,
  add constraint applications_payment_method_check
    check (payment_method in ('bank-transfer', 'cash', 'card-at-centre', 'other', 'sham-cash'));

create function public.submit_verified_enrolment(
  p_full_name text, p_email text, p_programme_id text, p_message text, p_challenge_hash text,
  p_funding_route text, p_organisation_name text, p_billing_contact text, p_billing_email text,
  p_billing_reference text, p_sponsorship_requested boolean, p_payment_method text, p_payment_note text,
  p_lang text, p_phone text, p_location text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved_id uuid;
  saved_contact uuid;
  clean_email text := lower(btrim(p_email));
  clean_location text := nullif(btrim(p_location), '');
  result jsonb;
begin
  if p_funding_route is null or p_lang is null or p_lang not in ('en', 'ar', 'tr', 'ru') then
    raise exception 'Invalid application details' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('verified-enrolment:site', 0));
  if (select count(*) from public.applications where created_at >= now() - interval '1 hour') >= 30 then
    return null;
  end if;
  saved_id := public.record_application(
    p_full_name, clean_email, p_programme_id, p_message, p_challenge_hash,
    p_funding_route, p_organisation_name, p_billing_contact, p_billing_email,
    p_billing_reference, p_sponsorship_requested, p_payment_method, p_payment_note
  );
  if saved_id is null then
    return null;
  end if;

  saved_contact := public.upsert_contact(
    clean_email, p_full_name, p_phone, 'enrolment', p_programme_id, p_funding_route,
    p_organisation_name, p_sponsorship_requested
  );
  update public.contacts set location = coalesce(clean_location, location) where id = saved_contact;
  update public.applications a set
    phone = nullif(btrim(p_phone), ''), location = clean_location, lang = p_lang, contact_id = saved_contact
  where a.id = saved_id
  returning jsonb_build_object(
    'id', a.id,
    'reference', a.reference_code,
    'payment_quote', case when a.payment_method = 'sham-cash' and a.decision_status = 'approved'
        and a.expected_amount_minor is not null and not a.sponsorship_requested
      then jsonb_build_object('amountMinor', a.expected_amount_minor::text, 'currency', a.expected_currency)
    end
  ) into result;
  return result;
end;
$$;

revoke all on function public.submit_verified_enrolment(
  text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.submit_verified_enrolment(
  text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text
) to service_role;

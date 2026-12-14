-- Fee route for each application: charged to an organisation, exempted, or other
-- (self-paid or another arrangement). Only the chosen method is recorded; never card or bank details.
alter table public.applications
  add column funding_route text check (funding_route in ('organisation', 'exempt', 'other')),
  add column organisation_name text check (char_length(organisation_name) between 1 and 160),
  add column billing_contact text check (char_length(billing_contact) between 1 and 120),
  add column billing_email text check (char_length(billing_email) between 3 and 254 and billing_email = lower(btrim(billing_email))),
  add column billing_reference text check (char_length(billing_reference) between 1 and 80),
  add column exemption_reason text check (exemption_reason in ('scholarship', 'staff', 'partner', 'hardship', 'other')),
  add column payment_method text check (payment_method in ('bank-transfer', 'cash', 'card-at-centre', 'other')),
  add column payment_note text check (char_length(payment_note) <= 500);

-- Rows saved before this migration have no route; every new row has one with matching fields.
alter table public.applications add constraint applications_payment_fields check (
  funding_route is null
  or (funding_route = 'organisation' and organisation_name is not null and billing_contact is not null
      and billing_email is not null and exemption_reason is null and payment_method is null)
  or (funding_route = 'exempt' and exemption_reason is not null and payment_method is null
      and organisation_name is null and billing_contact is null and billing_email is null and billing_reference is null)
  or (funding_route = 'other' and payment_method is not null and exemption_reason is null
      and organisation_name is null and billing_contact is null and billing_email is null and billing_reference is null)
);

-- New enrolments are open for Management only for now; widen this list as programmes open.
alter table public.applications add constraint applications_enrolment_open check (
  funding_route is null or programme_id in ('management')
);

drop function public.record_application(text, text, text, text, text);

create function public.record_application(
  p_full_name text,
  p_email text,
  p_programme_id text,
  p_message text,
  p_challenge_hash text,
  p_funding_route text,
  p_organisation_name text,
  p_billing_contact text,
  p_billing_email text,
  p_billing_reference text,
  p_exemption_reason text,
  p_payment_method text,
  p_payment_note text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(p_email));
  application_id uuid;
begin
  -- Serialize checks for the same address so parallel requests share the limit.
  perform pg_advisory_xact_lock(hashtextextended('apply:' || normalized_email, 0));

  if (select count(*) from public.applications
      where email = normalized_email and created_at >= now() - interval '1 hour') >= 3 then
    return null;
  end if;

  insert into public.applications (
    full_name, email, programme_id, message, consent_at, challenge_hash,
    funding_route, organisation_name, billing_contact, billing_email, billing_reference,
    exemption_reason, payment_method, payment_note
  )
  values (
    btrim(p_full_name), normalized_email, p_programme_id, nullif(btrim(p_message), ''), now(), p_challenge_hash,
    p_funding_route, nullif(btrim(p_organisation_name), ''), nullif(btrim(p_billing_contact), ''),
    nullif(lower(btrim(p_billing_email)), ''), nullif(btrim(p_billing_reference), ''),
    p_exemption_reason, p_payment_method, nullif(btrim(p_payment_note), '')
  )
  on conflict (challenge_hash) do nothing
  returning id into application_id;

  return application_id;
end;
$$;

revoke all on function public.record_application(text, text, text, text, text, text, text, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.record_application(text, text, text, text, text, text, text, text, text, text, text, text, text)
  to service_role;

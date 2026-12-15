-- Enrolment form: phone/WhatsApp and city/country (both optional).
-- Additive only: two columns and a new 15-argument submit_enrolment next to the 13-argument one
-- from migration 20261214000500, which stays in place for any page still open on the old form.

alter table public.applications
  add column if not exists phone text check (char_length(phone) <= 40),
  add column if not exists location text check (char_length(location) <= 120);

alter table public.contacts
  add column if not exists location text check (char_length(location) <= 120);

create function public.submit_enrolment(
  p_full_name text,
  p_email text,
  p_programme_id text,
  p_message text,
  p_funding_route text,
  p_organisation_name text,
  p_billing_contact text,
  p_billing_email text,
  p_billing_reference text,
  p_sponsorship_requested boolean,
  p_payment_method text,
  p_payment_note text,
  p_lang text,
  p_phone text,
  p_location text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  clean_location text := nullif(btrim(coalesce(p_location, '')), '');
  application_id uuid;
begin
  application_id := public.submit_enrolment(
    p_full_name, p_email, p_programme_id, p_message, p_funding_route, p_organisation_name,
    p_billing_contact, p_billing_email, p_billing_reference, p_sponsorship_requested,
    p_payment_method, p_payment_note, p_lang
  );
  if application_id is null then
    return null;
  end if;

  update public.applications
  set phone = clean_phone, location = clean_location
  where id = application_id;

  update public.contacts c
  set phone = coalesce(clean_phone, c.phone), location = coalesce(clean_location, c.location)
  from public.applications a
  where a.id = application_id and c.id = a.contact_id;

  return application_id;
end;
$$;

revoke all on function public.submit_enrolment(text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text) from public;
grant execute on function public.submit_enrolment(text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text) to anon, authenticated;

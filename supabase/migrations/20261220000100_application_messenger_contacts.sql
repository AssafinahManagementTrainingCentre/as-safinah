-- Keep an applicant's Telegram contact with the application. The existing phone
-- field is used for the WhatsApp number on the enrolment form.
alter table public.applications
  add column telegram_contact text
    check (telegram_contact is null or char_length(telegram_contact) <= 120);

-- Keep the existing intake RPC available for clients already open in a browser.
-- The new RPC adds the Telegram contact in the same transaction as submission.
create function public.submit_verified_enrolment_with_contacts(
  p_full_name text, p_email text, p_programme_id text, p_message text, p_challenge_hash text,
  p_funding_route text, p_organisation_name text, p_billing_contact text, p_billing_email text,
  p_billing_reference text, p_sponsorship_requested boolean, p_payment_method text, p_payment_note text,
  p_lang text, p_phone text, p_location text, p_telegram_contact text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved jsonb;
  clean_telegram text := nullif(btrim(p_telegram_contact), '');
begin
  if clean_telegram is not null and (char_length(clean_telegram) > 120 or clean_telegram ~ '[[:cntrl:]]') then
    raise exception 'Invalid Telegram contact' using errcode = '22023';
  end if;

  saved := public.submit_verified_enrolment(
    p_full_name, p_email, p_programme_id, p_message, p_challenge_hash,
    p_funding_route, p_organisation_name, p_billing_contact, p_billing_email,
    p_billing_reference, p_sponsorship_requested, p_payment_method, p_payment_note,
    p_lang, p_phone, p_location
  );
  if saved is null then return null; end if;

  update public.applications
  set telegram_contact = clean_telegram
  where id = (saved ->> 'id')::uuid;
  return saved;
end;
$$;

revoke all on function public.submit_verified_enrolment_with_contacts(
  text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text, text
) from public, anon, authenticated, service_role;
grant execute on function public.submit_verified_enrolment_with_contacts(
  text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, text, text, text
) to service_role;

-- Delivery claims now include the applicant's contact details and message.
-- All earlier rows remain valid and yield null for an absent Telegram contact.
drop function public.claim_application_deliveries_with_payment_buttons();
create function public.claim_application_deliveries_with_payment_buttons()
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz, reference_code text,
  payment_available boolean, phone text, telegram_contact text, message text
)
language sql security definer set search_path = ''
as $$
  select d.*, (a.expected_amount_minor is not null and a.expected_currency = 'SYP'
    and a.decision_status = 'approved' and not exists (
      select 1 from public.payments p where p.application_id = a.id and p.status = 'paid'
    )), a.phone, a.telegram_contact, a.message
  from public.claim_application_deliveries_with_payments() d
  join public.applications a on a.id = d.application_id;
$$;

revoke all on function public.claim_application_deliveries_with_payment_buttons()
  from public, anon, authenticated, service_role;
grant execute on function public.claim_application_deliveries_with_payment_buttons() to service_role;

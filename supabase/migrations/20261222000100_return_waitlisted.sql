-- Tell the booking page whether the new application holds a seat. The payment quote is returned for
-- Sham Cash only, so without this a cash booking looked the same as a place on the waiting list.
create or replace function public.submit_verified_enrolment_with_contacts(
  p_full_name text, p_email text, p_programme_id text, p_message text, p_challenge_hash text,
  p_funding_route text, p_organisation_name text, p_billing_contact text, p_billing_email text,
  p_billing_reference text, p_sponsorship_requested boolean, p_payment_method text, p_payment_note text,
  p_lang text, p_phone text, p_location text, p_telegram_contact text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved jsonb;
  seat_waitlisted boolean;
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
  where id = (saved ->> 'id')::uuid
  returning waitlisted into seat_waitlisted;
  return saved || jsonb_build_object('waitlisted', seat_waitlisted);
end;
$$;

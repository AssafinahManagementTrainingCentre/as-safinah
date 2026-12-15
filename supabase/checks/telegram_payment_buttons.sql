-- Run on a disposable database. No Telegram requests are made.
begin;

insert into public.admin_memberships (telegram_user_id, display_name, can_confirm_payments)
values (987654330, 'Payment button test operator', true),
       (987654331, 'Second test operator', true);

do $$
declare
  unpaid_ref text;
  first_ref text;
  second_ref text;
  first_draft uuid;
  second_draft uuid;
  step_response jsonb;
begin
  select public.record_application_with_reference('Unpriced button fixture', 'button-unpriced@example.test',
    'management', '', repeat('3', 64))->>'reference' into unpaid_ref;
  update public.courses set price_minor = 10000, currency = 'SYP', accepts_payments = true where id = 'management';
  select public.record_application_with_reference('First button fixture', 'button-first@example.test',
    'management', '', repeat('4', 64))->>'reference' into first_ref;
  select public.record_application_with_reference('Second button fixture', 'button-second@example.test',
    'management', '', repeat('5', 64))->>'reference' into second_ref;

  if (select count(*) from public.claim_application_deliveries_with_payment_buttons()
      where channel = 'telegram' and (
        reference_code = unpaid_ref and payment_available is false
        or reference_code in (first_ref, second_ref) and payment_available is true
      )) <> 3 then
    raise exception 'Delivery eligibility for the payment button is incorrect';
  end if;
  if public.telegram_payment_step(987654332, 'open', first_ref)->>'status' <> 'forbidden'
    or public.telegram_payment_step(987654330, 'open', unpaid_ref)->>'status' <> 'not_ready' then
    raise exception 'Payment flow opened without authorization or a quote';
  end if;

  step_response := public.telegram_payment_step(987654330, 'open', first_ref);
  first_draft := (step_response->>'draftId')::uuid;
  if step_response->>'status' <> 'collect' or first_draft is null then
    raise exception 'Valid application did not open the payment flow';
  end if;
  if public.telegram_payment_step(987654331, 'review', null, first_draft, 10000, 'BUTTON-TEST')->>'status' <> 'expired'
    or public.telegram_payment_step(987654330, 'review', null, first_draft, 9900, 'BUTTON-TEST')->>'status' <> 'quote_mismatch'
    or public.telegram_payment_step(987654330, 'confirm', null, first_draft)->>'status' <> 'invalid_details' then
    raise exception 'Ineligible review or confirmation was accepted';
  end if;
  if public.telegram_payment_step(987654330, 'review', null, first_draft, 10000, 'BUTTON-TEST')->>'status' <> 'review'
    or exists (select 1 from public.payments where transaction_reference = 'BUTTON-TEST') then
    raise exception 'Review should prepare the original transfer without recording a payment';
  end if;
  if public.telegram_payment_step(987654330, 'review', null, first_draft, 10000, 'DIFFERENT-ID')->>'status' <> 'review_locked'
    or public.telegram_payment_step(987654331, 'confirm', null, first_draft)->>'status' <> 'expired' then
    raise exception 'A review could be modified or confirmed by another operator';
  end if;
  if public.telegram_payment_step(987654330, 'confirm', null, first_draft)->>'status' <> 'confirmed' then
    raise exception 'Final approval was rejected';
  end if;
  if public.telegram_payment_step(987654330, 'confirm', null, first_draft)->>'status' <> 'already_confirmed'
    or (select count(*) from public.payments where transaction_reference = 'BUTTON-TEST') <> 1
    or not exists (select 1 from public.application_deliveries d join public.applications a on a.id = d.application_id
      where a.reference_code = first_ref and d.channel = 'sheets_payment')
    or exists (select 1 from public.telegram_payment_drafts where id = first_draft and transaction_reference is not null) then
    raise exception 'Confirmation did not produce exactly one payment and a Sheets update';
  end if;

  second_draft := (public.telegram_payment_step(987654330, 'open', second_ref)->>'draftId')::uuid;
  if public.telegram_payment_step(987654330, 'review', null, second_draft, 10000, 'button-test')->>'status' <> 'duplicate_transfer' then
    raise exception 'Duplicate ID accepted for a second application';
  end if;
  update public.telegram_payment_drafts set expires_at = now() - interval '1 second' where id = second_draft;
  if public.telegram_payment_step(987654330, 'review', null, second_draft, 10000, 'BUTTON-OTHER')->>'status' <> 'expired' then
    raise exception 'Expired prompt still accepted details';
  end if;
  if has_function_privilege('authenticated', 'public.telegram_payment_step(bigint,text,text,uuid,bigint,text)', 'execute')
    or has_table_privilege('service_role', 'public.telegram_payment_drafts', 'select') then
    raise exception 'Unexpected direct payment draft access';
  end if;
end;
$$;

rollback;

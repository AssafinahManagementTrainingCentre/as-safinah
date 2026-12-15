begin;

insert into public.admin_memberships (telegram_user_id, display_name, can_confirm_payments)
values (987654324, 'Sheet test operator', true);
update public.courses set price_minor = 10000, currency = 'SYP', accepts_payments = true where id = 'management';

do $$
declare
  fixture_ref text;
  fixture_id uuid;
  payment_lease uuid;
begin
  select public.record_application_with_reference('Paid Sheet Fixture', 'paid-sheet@example.test',
    'management', '', repeat('f', 64))->>'reference' into fixture_ref;
  select id into fixture_id from public.applications where reference_code = fixture_ref;

  if public.confirm_sham_cash_payment(987654324, fixture_ref, 9999, 'SYP', 'SHEET-TEST-1') <> 'quote_mismatch'
    or exists (select 1 from public.application_deliveries
      where application_id = fixture_id and channel = 'sheets_payment')
  then
    raise exception 'Rejected payment was queued';
  end if;
  if public.confirm_sham_cash_payment(987654324, fixture_ref, 10000, 'SYP', 'SHEET-TEST-1') <> 'confirmed' then
    raise exception 'Payment was rejected';
  end if;
  if public.confirm_sham_cash_payment(987654324, fixture_ref, 10000, 'SYP', 'SHEET-TEST-1') <> 'already_confirmed' then
    raise exception 'Payment replay was rejected';
  end if;
  if (select count(*) from public.claim_application_deliveries_with_reference()
      where application_id = fixture_id and channel in ('sheets', 'telegram')) <> 2
    or exists (select 1 from public.application_deliveries where application_id = fixture_id
      and channel = 'sheets_payment' and lease_token is not null)
  then
    raise exception 'Legacy delivery API has changed';
  end if;
  select lease_token into payment_lease from public.claim_application_deliveries_with_payments()
    where application_id = fixture_id and channel = 'sheets_payment' and reference_code = fixture_ref;
  if payment_lease is null or not public.finish_application_delivery(payment_lease, true, 0) then
    raise exception 'Payment delivery could not be completed';
  end if;
  if exists (select 1 from public.claim_application_deliveries_with_payments() where application_id = fixture_id)
    or not exists (select 1 from public.application_deliveries where application_id = fixture_id
      and channel = 'sheets_payment' and delivered_at is not null and attempts = 1)
  then
    raise exception 'A completed payment was delivered twice';
  end if;
end;
$$;

rollback;

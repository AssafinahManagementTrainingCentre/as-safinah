-- Run in a disposable database. The fixtures roll back, but sequences can advance.
begin;

insert into public.admin_memberships (telegram_user_id, display_name, is_active, can_confirm_payments)
values (987654321, 'Payment test operator', true, true),
       (987654322, 'Inactive payment operator', false, true);

do $$
declare
  first_ref text;
  second_ref text;
begin
  select public.record_application_with_reference('Fixture without quote', 'no-quote@example.test',
    'management', '', repeat('c', 64))->>'reference' into first_ref;
  if public.confirm_sham_cash_payment(987654321, first_ref, 10000, 'SYP', 'TEST-01') <> 'not_ready' then
    raise exception 'Application without a quote was payable';
  end if;

  update public.courses set price_minor = 10000, currency = 'SYP', accepts_payments = true
    where id = 'management';
  select public.record_application_with_reference('First fixture', 'payment-first@example.test',
    'management', '', repeat('d', 64))->>'reference' into first_ref;
  select public.record_application_with_reference('Second fixture', 'payment-second@example.test',
    'management', '', repeat('e', 64))->>'reference' into second_ref;

  if public.confirm_sham_cash_payment(987654322, first_ref, 10000, 'SYP', 'TEST-01') <> 'forbidden'
    or public.confirm_sham_cash_payment(987654323, first_ref, 10000, 'SYP', 'TEST-01') <> 'forbidden'
    or public.confirm_sham_cash_payment(987654321, first_ref, 9999, 'SYP', 'TEST-01') <> 'quote_mismatch'
    or public.confirm_sham_cash_payment(987654321, first_ref, 10000, 'USD', 'TEST-01') <> 'quote_mismatch'
  then
    raise exception 'Invalid payment was accepted';
  end if;
  if public.confirm_sham_cash_payment(987654321, first_ref, 10000, 'SYP', 'TEST-01') <> 'confirmed' then
    raise exception 'Valid payment was rejected';
  end if;
  if public.confirm_sham_cash_payment(987654321, first_ref, 10000, 'SYP', 'TEST-01') <> 'already_confirmed'
    or public.confirm_sham_cash_payment(987654321, second_ref, 10000, 'SYP', 'test-01') <> 'duplicate_transfer'
  then
    raise exception 'Confirmation or replay handling failed';
  end if;

  if (select count(*) from public.payments where lower(transaction_reference) = 'test-01') <> 1
    or (select count(*) from public.audit_logs where action = 'payment.confirmed'
      and metadata->>'reference' = first_ref) <> 1
    or exists (select 1 from public.enrollments e join public.applications a on a.id = e.application_id
      where a.reference_code = first_ref)
  then
    raise exception 'Incorrect side effects after payment confirmation';
  end if;
  if has_function_privilege('anon', 'public.confirm_sham_cash_payment(bigint,text,bigint,text,text)', 'execute')
    or has_function_privilege('authenticated', 'public.confirm_sham_cash_payment(bigint,text,bigint,text,text)', 'execute')
    or not has_function_privilege('service_role', 'public.confirm_sham_cash_payment(bigint,text,bigint,text,text)', 'execute')
  then
    raise exception 'Incorrect RPC access';
  end if;
end;
$$;

rollback;

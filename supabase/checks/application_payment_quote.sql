begin;

do $$
declare
  saved jsonb;
begin
  saved := public.record_application_with_reference('Quote fixture', 'quote-missing@example.test',
    'management', '', repeat('1', 64));
  if saved->'payment_quote' is distinct from 'null'::jsonb then
    raise exception 'An unpriced application returned payment instructions';
  end if;
  update public.courses set price_minor = 10000, currency = 'SYP', accepts_payments = true where id = 'management';
  saved := public.record_application_with_reference('Quote fixture', 'quote-priced@example.test',
    'management', '', repeat('2', 64));
  if saved->'payment_quote' is distinct from '{"amountMinor":"10000","currency":"SYP"}'::jsonb
    or (saved->>'reference') !~ '^AS-[0-9]{4,}$' then
    raise exception 'Missing fixed price or public reference';
  end if;
  if public.record_application_with_reference('Quote fixture', 'quote-priced@example.test',
    'management', '', repeat('2', 64)) is not null then
    raise exception 'A reused challenge accepted another application';
  end if;
  if has_function_privilege('anon', 'public.record_application_with_reference(text,text,text,text,text)', 'execute')
    or not has_function_privilege('service_role', 'public.record_application_with_reference(text,text,text,text,text)', 'execute')
  then
    raise exception 'Incorrect payment quote RPC access';
  end if;
end;
$$;

rollback;

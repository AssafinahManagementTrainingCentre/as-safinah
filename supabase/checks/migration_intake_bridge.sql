-- Run on the combined schema in a disposable database.
begin;

do $$
declare
  legacy_id uuid;
  application jsonb;
  application_id uuid;
begin
  legacy_id := public.submit_enrolment(
    'Legacy fixture', 'migration-legacy@example.test', 'management',
    'Legacy message', 'self', null, null, null, null, false, 'cash', null,
    'en', 'test number', 'test city'
  );
  if not exists (
    select 1 from public.applications
    where id = legacy_id and phone = 'test number' and location = 'test city'
      and payment_method = 'cash' and contact_id is not null and reference_code is not null
  ) then
    raise exception 'The older application form lost fields after the migration';
  end if;

  update public.courses
  set price_minor = 10000, currency = 'SYP', accepts_payments = true
  where id = 'engineering';

  application := public.record_application_with_reference(
    'Engineering fixture', 'migration-engineering@example.test', 'engineering', '', repeat('a', 64)
  );
  application_id := (application->>'id')::uuid;
  if application_id is null or application->>'reference' is null or
    application->'payment_quote' is distinct from '{"amountMinor":"10000","currency":"SYP"}'::jsonb then
    raise exception 'The shared application form did not return the Engineering payment quote';
  end if;
  if (select array_agg(channel order by channel) from public.application_deliveries
      where application_deliveries.application_id = (application->>'id')::uuid)
      is distinct from array['sheets', 'telegram']
    or (select count(*) from public.reply_queue
      where kind = 'registration' and source_id = application_id::text) <> 1 then
    raise exception 'Expected one queued delivery per channel';
  end if;
end;
$$;

rollback;

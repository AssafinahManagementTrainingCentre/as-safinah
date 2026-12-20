-- Development-only fixtures. The transaction rolls back; sequences may still advance.
begin;

-- This check exercises the schema constraints directly. Automatic grants have a separate check.
do $$
begin
  if exists (select 1 from pg_trigger where tgrelid = 'public.payments'::regclass and tgname = 'grant_access_after_payment') then
    alter table public.payments disable trigger grant_access_after_payment;
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.applications'::regclass and tgname = 'grant_access_after_application_link') then
    alter table public.applications disable trigger grant_access_after_application_link;
  end if;
end;
$$;

insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-4000-8000-000000000001', 'stage2-student@example.test', now()),
  ('10000000-0000-4000-8000-000000000002', 'stage2-pending@example.test', null);

insert into public.admin_memberships (id, telegram_user_id, display_name, can_confirm_payments)
values ('10000000-0000-4000-8000-000000000003', 987654321, 'Development fixture', true);

update public.courses set price_minor = 100, currency = 'SYP', accepts_payments = true
where id = 'management';

do $$
declare
  student_id constant uuid := '10000000-0000-4000-8000-000000000001';
  pending_id constant uuid := '10000000-0000-4000-8000-000000000002';
  admin_id constant uuid := '10000000-0000-4000-8000-000000000003';
  first_app uuid;
  other_app uuid;
  first_payment uuid;
  other_payment uuid;
  test_currency text;
  named_role text;
begin
  first_app := public.record_application('Fixture A', 'stage2-student@example.test', 'management', '', repeat('a', 64));
  other_app := public.record_application('Fixture B', 'stage2-pending@example.test', 'management', '', repeat('b', 64));
  if first_app is null or other_app is null then raise exception 'Could not create the fixtures'; end if;

  if not exists (select 1 from public.applications where id = first_app and decision_status = 'approved'
      and expected_amount_minor = 100 and expected_currency = 'SYP') then
    raise exception 'Automatic approval or source price not stored';
  end if;
  if exists (select 1 from public.payments where application_id = first_app)
    or exists (select 1 from public.enrollments where application_id = first_app) then
    raise exception 'An application should not implicitly pay or unlock a course';
  end if;
  update public.courses set price_minor = 200 where id = 'management';
  if (select expected_amount_minor from public.applications where id = first_app) <> 100 then
    raise exception 'Previously quoted price changed with the catalogue';
  end if;
  begin
    update public.applications set expected_amount_minor = 200 where id = first_app;
    raise exception 'Accepted a change to the quoted price on the application';
  exception when check_violation then null;
  end;
  update public.applications set user_id = student_id where id = first_app;
  update public.applications set user_id = pending_id where id = other_app;

  foreach test_currency in array array['SYP', 'USD'] loop
    begin
      insert into public.payments (application_id, method, status, amount_minor, currency, transaction_reference, confirmed_by, confirmed_at)
      values (first_app, 'sham_cash', 'paid', case when test_currency = 'SYP' then 99 else 100 end,
        test_currency, 'TEST-INVALID', admin_id, now());
      raise exception 'Paid record accepted the wrong amount or currency';
    exception when foreign_key_violation then null;
    end;
  end loop;

  begin
    insert into public.payments (application_id, method, status, amount_minor, currency, confirmed_by, confirmed_at)
    values (first_app, 'sham_cash', 'paid', 100, 'SYP', admin_id, now());
    raise exception 'Accepted a confirmed Sham Cash payment without a transaction reference';
  exception when check_violation then null;
  end;

  insert into public.payments (application_id, method, status, amount_minor, currency, transaction_reference, confirmed_by, confirmed_at)
  values (first_app, 'sham_cash', 'paid', 100, 'SYP', 'TEST-TRANSFER-01', admin_id, now())
  returning id into first_payment;

  begin
    insert into public.payments (application_id, method, status, amount_minor, currency, confirmed_by, confirmed_at)
    values (first_app, 'cash', 'paid', 100, 'SYP', admin_id, now());
    raise exception 'Accepted a second confirmed payment for the same application';
  exception when unique_violation then null;
  end;

  begin
    insert into public.payments (application_id, method, status, amount_minor, currency, transaction_reference, confirmed_by, confirmed_at)
    values (other_app, 'sham_cash', 'paid', 100, 'SYP', 'test-transfer-01', admin_id, now());
    raise exception 'Accepted reuse of the same Sham Cash transaction';
  exception when unique_violation then null;
  end;

  insert into public.payments (application_id, method, status, amount_minor, currency, confirmed_by, confirmed_at)
  values (other_app, 'cash', 'paid', 100, 'SYP', admin_id, now()) returning id into other_payment;

  begin
    insert into public.enrollments (application_id, payment_id, user_id, course_id, status, granted_at)
    values (other_app, other_payment, pending_id, 'management', 'active', now());
    raise exception 'Granted access to an account with unconfirmed email';
  exception when check_violation then null;
  end;

  begin
    insert into public.enrollments (application_id, payment_id, user_id, course_id, status, granted_at)
    values (first_app, first_payment, student_id, 'education', 'active', now());
    raise exception 'Granted access to a different course';
  exception when foreign_key_violation then null;
  end;

  update public.applications set decision_status = 'pending' where id = first_app;
  begin
    insert into public.enrollments (application_id, payment_id, user_id, course_id, status, granted_at)
    values (first_app, first_payment, student_id, 'management', 'active', now());
    raise exception 'Granted active access for an application awaiting approval';
  exception when foreign_key_violation then null;
  end;
  update public.applications set decision_status = 'approved' where id = first_app;

  update public.payments set status = 'under_review' where id = first_payment;
  begin
    insert into public.enrollments (application_id, payment_id, user_id, course_id, status, granted_at)
    values (first_app, first_payment, student_id, 'management', 'active', now());
    raise exception 'Granted active access before payment';
  exception when foreign_key_violation then null;
  end;
  update public.payments set status = 'paid' where id = first_payment;

  insert into public.enrollments (application_id, payment_id, user_id, course_id, status, granted_at)
  values (first_app, first_payment, student_id, 'management', 'active', now());

  begin
    update public.payments set status = 'reversed' where id = first_payment;
    raise exception 'Reversed a payment while leaving the corresponding access active';
  exception when foreign_key_violation then null;
  end;
  update public.enrollments set status = 'revoked', revoked_at = now() where application_id = first_app;
  update public.payments set status = 'reversed' where id = first_payment;
  if not exists (select 1 from public.payments where id = first_payment and status = 'reversed') then
    raise exception 'Reversing payment should preserve it in history';
  end if;

  foreach named_role in array array['anon', 'authenticated', 'service_role'] loop
    if exists (
      select 1 from unnest(array['applications','courses','profiles','payments','enrollments','admin_memberships','audit_logs']) t
      where has_table_privilege(named_role, 'public.' || t, 'insert,update,delete')
        or has_any_column_privilege(named_role, 'public.' || t, 'insert,update')
    ) then
      raise exception 'Role % has direct write privileges', named_role;
    end if;
  end loop;
  if has_column_privilege('authenticated', 'public.applications', 'challenge_hash', 'select') or
     has_column_privilege('authenticated', 'public.payments', 'transaction_reference', 'select') then
    raise exception 'Student role can read internal fields';
  end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

do $$
begin
  if (select count(*) from public.applications where user_id in (
    '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'
  )) <> 1 or not exists (
    select 1 from public.applications where user_id = '10000000-0000-4000-8000-000000000001'
  ) then
    raise exception 'Application row access is not isolated';
  end if;
  if not exists (select 1 from public.payments where status = 'reversed') or
     exists (select 1 from public.payments where status = 'paid') then
    raise exception 'Payment row access is not isolated';
  end if;
  if not exists (select 1 from public.enrollments where course_id = 'management' and status = 'revoked') then
    raise exception 'Student cannot read their own access status';
  end if;
end;
$$;

rollback;

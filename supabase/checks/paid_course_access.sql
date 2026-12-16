begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-4000-8000-000000000011', 'paid-first@example.test', now()),
  ('10000000-0000-4000-8000-000000000012', 'linked-first@example.test', now()),
  ('10000000-0000-4000-8000-000000000013', 'other-enrollment@example.test', now());

insert into public.admin_memberships (telegram_user_id, display_name, can_confirm_payments)
values (987654341, 'Access test operator', true);

update public.courses set price_minor = 10000, currency = 'SYP', accepts_payments = true where id = 'management';

do $$
declare
  first_app uuid;
  first_ref text;
  second_app uuid;
  second_ref text;
  invitation text;
begin
  first_app := public.record_application('Paid First', 'paid-first@example.test', 'management', '', repeat('6', 64));
  select reference_code into first_ref from public.applications where id = first_app;
  second_app := public.record_application('Linked First', 'linked-first@example.test', 'management', '', repeat('7', 64));
  select reference_code into second_ref from public.applications where id = second_app;

  if public.confirm_sham_cash_payment(987654341, first_ref, 10000, 'SYP', 'ENROLLMENT-FIRST') <> 'confirmed'
    or exists (select 1 from public.enrollments where application_id = first_app) then
    raise exception 'Payment alone granted access or failed to record';
  end if;

  invitation := public.issue_application_claim(first_app);
  perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000013', true);
  if public.claim_application(invitation) then raise exception 'Wrong account could claim the paid application'; end if;
  if exists (select 1 from public.list_student_course_access()) then
    raise exception 'A different account can see the paid course';
  end if;
  perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000011', true);
  if not public.claim_application(invitation) then raise exception 'Correct account could not link'; end if;
  if (select array_agg(course_id) from public.list_student_course_access()) is distinct from array['management'] then
    raise exception 'Linking a paid application did not grant precisely the paid course';
  end if;

  perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000012', true);
  if not public.claim_application(public.issue_application_claim(second_app)) then
    raise exception 'Correct account could not link the unpaid application';
  end if;
  if exists (select 1 from public.list_student_course_access()) then
    raise exception 'An unpaid application granted access';
  end if;
  if public.confirm_sham_cash_payment(987654341, second_ref, 10000, 'SYP', 'ENROLLMENT-SECOND') <> 'confirmed' then
    raise exception 'Could not confirm payment after linking';
  end if;
  if (select array_agg(course_id) from public.list_student_course_access()) is distinct from array['management']
    or public.confirm_sham_cash_payment(987654341, second_ref, 10000, 'SYP', 'ENROLLMENT-SECOND') <> 'already_confirmed'
    or (select count(*) from public.audit_logs where action = 'course.access_granted'
      and metadata->>'application_id' = second_app::text) <> 1 then
    raise exception 'Confirmation did not grant exactly one paid course';
  end if;

  update auth.users set email = 'changed-address@example.test' where id = '10000000-0000-4000-8000-000000000012';
  if exists (select 1 from public.list_student_course_access()) then
    raise exception 'An account with a different email can access the course';
  end if;
  update auth.users set email = 'linked-first@example.test' where id = '10000000-0000-4000-8000-000000000012';
  update public.enrollments set status = 'revoked', revoked_at = now() where application_id = second_app;
  perform public.grant_paid_course_access(second_app);
  if exists (select 1 from public.list_student_course_access()) then
    raise exception 'Automatic enrollment overrode a revocation';
  end if;

  if has_function_privilege('anon', 'public.list_student_course_access()', 'execute')
    or not has_function_privilege('authenticated', 'public.list_student_course_access()', 'execute')
    or has_function_privilege('authenticated', 'public.grant_paid_course_access(uuid)', 'execute')
    or has_function_privilege('service_role', 'public.grant_paid_course_access(uuid)', 'execute')
  then
    raise exception 'Unexpected grant or access privileges';
  end if;
end;
$$;

rollback;

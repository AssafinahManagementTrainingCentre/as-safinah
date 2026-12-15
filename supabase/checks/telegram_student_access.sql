-- Disposable Development database. No Telegram requests are made.
begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-4000-8000-000000000021', 'invite-owner@example.test', now()),
  ('10000000-0000-4000-8000-000000000022', 'invite-other@example.test', now());

insert into public.admin_memberships (telegram_user_id, display_name, can_issue_claims, can_revoke_access, can_confirm_payments)
values (987654351, 'Invitation operator', true, false, true),
       (987654352, 'Revocation operator', false, true, false),
       (987654353, 'Payment-only operator', false, false, true);

update public.courses set price_minor = 10000, currency = 'SYP', accepts_payments = true where id = 'management';

do $$
declare
  fixture_id uuid;
  fixture_ref text;
  old_code text := repeat('8', 64);
  new_code text := repeat('9', 64);
  old_hash text := encode(sha256(convert_to(old_code, 'UTF8')), 'hex');
  new_hash text := encode(sha256(convert_to(new_code, 'UTF8')), 'hex');
  selected_enrollment uuid;
  response jsonb;
begin
  fixture_id := public.record_application('Invitation Fixture', 'invite-owner@example.test', 'management', '', repeat('8', 64));
  select reference_code into fixture_ref from public.applications where id = fixture_id;

  if public.telegram_student_access(987654353, 'menu', fixture_ref)->>'status' is distinct from 'forbidden'
    or public.telegram_student_access(987654352, 'invite', fixture_ref, 91001, old_hash)->>'status' is distinct from 'forbidden' then
    raise exception 'Unprivileged operator could inspect or issue an invitation';
  end if;
  response := public.telegram_student_access(987654351, 'menu', fixture_ref);
  if response->'canInvite' is distinct from 'true'::jsonb or response->'canRevoke' is distinct from 'false'::jsonb then
    raise exception 'Incorrect available actions';
  end if;
  if public.telegram_student_access(987654351, 'invite', fixture_ref, 91001, old_hash)->>'status' is distinct from 'invitation' then
    raise exception 'Could not issue invitation';
  end if;
  if public.telegram_student_access(987654351, 'invite', fixture_ref, 91001, old_hash)->>'status' is distinct from 'invitation'
    or (select count(*) from public.audit_logs where operation_key = 'telegram-invitation:91001') <> 1 then
    raise exception 'Duplicate audit entry after retry';
  end if;
  if public.telegram_student_access(987654351, 'invite', fixture_ref, 91002, new_hash)->>'status' is distinct from 'invitation' then
    raise exception 'Reissue failed';
  end if;
  if public.telegram_student_access(987654351, 'invite', fixture_ref, 91001, old_hash)->>'status' is distinct from 'invitation_unavailable' then
    raise exception 'An old delivery could restore a replaced invitation';
  end if;
  if public.confirm_sham_cash_payment(987654351, fixture_ref, 10000, 'SYP', 'INVITATION-QA') is distinct from 'confirmed' then
    raise exception 'Could not fund the application fixture';
  end if;
  perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000022', true);
  if public.claim_application(new_code) then raise exception 'The wrong student could use the invitation'; end if;
  perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000021', true);
  if public.claim_application(old_code) then raise exception 'The replaced invitation was accepted'; end if;
  if not public.claim_application(new_code) then raise exception 'The correct student could not claim the application'; end if;
  if public.claim_application(new_code) then raise exception 'The invitation could be reused'; end if;
  if (select array_agg(course_id) from public.list_student_course_access()) is distinct from array['management'] then
    raise exception 'Linking the paid application did not grant Management';
  end if;

  response := public.telegram_student_access(987654352, 'preview_revoke', fixture_ref);
  selected_enrollment := (response->>'enrollmentId')::uuid;
  if response->>'status' is distinct from 'preview_revoke' or selected_enrollment is null
    or not exists (select 1 from public.list_student_course_access()) then
    raise exception 'The preview should show the target without revoking anything';
  end if;
  if public.telegram_student_access(987654351, 'revoke', p_enrollment_id => selected_enrollment)->>'status' is distinct from 'forbidden'
    or public.telegram_student_access(987654352, 'revoke', p_enrollment_id => selected_enrollment)->>'status' is distinct from 'revoked' then
    raise exception 'Incorrect revocation authorization or state';
  end if;
  if public.telegram_student_access(987654352, 'revoke', p_enrollment_id => selected_enrollment)->>'status' is distinct from 'no_access'
    or exists (select 1 from public.list_student_course_access())
    or (select count(*) from public.payments p where p.application_id = fixture_id and p.status = 'paid') <> 1
    or (select count(*) from public.audit_logs l where l.action = 'course.access_revoked' and l.entity_id = selected_enrollment) <> 1 then
    raise exception 'Revocation left access, changed payment, or repeated the audit action';
  end if;
  if has_function_privilege('authenticated', 'public.telegram_student_access(bigint,text,text,bigint,text,uuid)', 'execute')
    or has_function_privilege('service_role', 'public.store_application_claim(uuid,bytea)', 'execute') then
    raise exception 'Unexpected operator RPC privileges';
  end if;
end;
$$;

rollback;

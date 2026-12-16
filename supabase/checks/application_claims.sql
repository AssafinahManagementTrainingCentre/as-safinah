-- Development-only fixtures. This transaction must run as the database owner.
begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('20000000-0000-4000-8000-000000000001', 'claim-owner@example.test', now()),
  ('20000000-0000-4000-8000-000000000002', 'claim-other@example.test', now()),
  ('20000000-0000-4000-8000-000000000003', 'claim-unverified@example.test', null);

do $$
declare
  owner_id constant uuid := '20000000-0000-4000-8000-000000000001';
  target_id uuid;
  unverified_id uuid;
  old_token text;
  valid_token text;
  unverified_token text;
begin
  if has_function_privilege('anon', 'public.claim_application(text)', 'execute') or
     has_function_privilege('authenticated', 'public.issue_application_claim(uuid)', 'execute') or
     not has_function_privilege('service_role', 'public.issue_application_claim(uuid)', 'execute') or
     not has_function_privilege('authenticated', 'public.claim_application(text)', 'execute') or
     has_table_privilege('authenticated', 'public.application_claims', 'select') then
    raise exception 'Incorrect invitation permissions';
  end if;

  target_id := public.record_application('Claim fixture', 'claim-owner@example.test', 'management', '', repeat('f', 64));
  unverified_id := public.record_application('Unverified fixture', 'claim-unverified@example.test', 'management', '', repeat('e', 64));
  old_token := public.issue_application_claim(target_id);
  valid_token := public.issue_application_claim(target_id);
  unverified_token := public.issue_application_claim(unverified_id);
  if old_token is null or valid_token is null or old_token = valid_token or unverified_token is null then
    raise exception 'Could not issue the claims';
  end if;

  perform set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);
  if public.claim_application(valid_token) then raise exception 'Claim accepted another account'; end if;
  perform set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000003', true);
  if public.claim_application(unverified_token) then raise exception 'Claim accepted an unverified email'; end if;
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  if public.claim_application(old_token) then raise exception 'A replaced invitation still works'; end if;

  update public.application_claims
  set issued_at = now() - interval '3 hours', expires_at = now() - interval '1 hour'
  where application_id = target_id;
  if public.claim_application(valid_token) then raise exception 'An expired invitation still works'; end if;
  valid_token := public.issue_application_claim(target_id);
  if public.claim_application(valid_token) is distinct from true then
    raise exception 'Verified owner could not claim the application';
  end if;
  if public.claim_application(valid_token) then raise exception 'The used invitation still works'; end if;
  if public.issue_application_claim(target_id) is not null then raise exception 'A linked application was reissued'; end if;
  if not exists (select 1 from public.applications where id = target_id and user_id = owner_id)
     or not exists (select 1 from public.profiles where id = owner_id)
     or exists (select 1 from public.enrollments where application_id = target_id) then
    raise exception 'Link should create only the association and profile';
  end if;
end;
$$;

set local role authenticated;
do $$
begin
  if (select count(*) from public.profiles where id = '20000000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'Student cannot read their profile after linking';
  end if;
  if (select count(*) from public.applications where user_id = '20000000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'Student cannot read their own linked application';
  end if;
end;
$$;

rollback;

begin;

do $$
declare
  role_name text;
begin
  foreach role_name in array array['anon', 'authenticated'] loop
    if has_table_privilege(role_name, 'public.applications', 'select,insert,update,delete') or
       has_function_privilege(role_name, 'public.record_application(text,text,text,text,text)', 'execute') then
      raise exception 'Browser role % has direct access to applications', role_name;
    end if;
  end loop;

  if not has_function_privilege('service_role', 'public.record_application(text,text,text,text,text)', 'execute') or
     has_table_privilege('service_role', 'public.applications', 'select,insert,update,delete') or
     not (select relrowsecurity from pg_class where oid = 'public.applications'::regclass) then
    raise exception 'Expected restricted application RPC and enabled RLS';
  end if;
end;
$$;

set local role service_role;

do $$
begin
  for i in 1..3 loop
    if public.record_application('Test Student', ' Student@example.test ', 'management', '', repeat(i::text, 64)) is null then
      raise exception 'Test application % did not save', i;
    end if;
  end loop;

  if public.record_application('Test Student', 'student@example.test', 'management', '', repeat('4', 64)) is not null then
    raise exception 'Hourly limit did not apply';
  end if;

  if public.record_application('Other Student', 'other@example.test', 'education', '', repeat('1', 64)) is not null then
    raise exception 'Challenge was reused';
  end if;
end;
$$;

reset role;

do $$
begin
  if not exists (
    select 1 from public.applications where email = 'student@example.test' and programme_id = 'management'
      and status = 'received' and consent_at is not null and message is null
  ) then
    raise exception 'Saved application did not match expected fields';
  end if;
end;
$$;

rollback;

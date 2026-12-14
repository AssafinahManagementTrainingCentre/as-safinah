-- Checks the handbook reader migration on a test database. Everything is rolled back.
begin;

do $$
declare
  role_name text;
  table_name text;
begin
  foreach role_name in array array['anon', 'authenticated'] loop
    foreach table_name in array array['public.enrolments', 'public.handbook_sections', 'public.student_devices', 'public.handbook_access_log'] loop
      if has_table_privilege(role_name, table_name, 'select,insert,update,delete') then
        raise exception 'Browser role % can reach % directly', role_name, table_name;
      end if;
      if not (select relrowsecurity from pg_class where oid = table_name::regclass) then
        raise exception 'RLS is off on %', table_name;
      end if;
    end loop;
  end loop;
  if has_function_privilege('anon', 'public.read_handbook_section(text,integer,text,uuid)', 'execute') or
     has_function_privilege('anon', 'public.my_enrolments()', 'execute') or
     not has_function_privilege('authenticated', 'public.read_handbook_section(text,integer,text,uuid)', 'execute') then
    raise exception 'Expected the reader functions for signed-in users only';
  end if;
end;
$$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'student@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'outsider@example.test');
insert into public.enrolments (email, course_id, full_name) values ('student@example.test', 'management', 'Test Student');
insert into public.handbook_sections (course_id, section_number, lang, title, body) values
  ('management', 1, 'en', 'Section one', '## Heading' || chr(10) || chr(10) || 'Body text.'),
  ('management', 1, 'ar', 'القسم الأول', 'نص.');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","email":"Student@Example.test"}';

do $$
declare
  result jsonb;
  device_a uuid := '10000000-0000-4000-8000-00000000000a';
  device_b uuid := '10000000-0000-4000-8000-00000000000b';
  device_c uuid := '10000000-0000-4000-8000-00000000000c';
begin
  result := public.read_handbook_section('management', 1, 'ar', device_a);
  if result ->> 'title' <> 'القسم الأول' or result -> 'reader' ->> 'email' <> 'student@example.test' then
    raise exception 'Expected the Arabic section with reader details, got %', result;
  end if;
  result := public.read_handbook_section('management', 1, 'tr', device_b);
  if result ->> 'lang' <> 'en' then raise exception 'Expected English fallback, got %', result; end if;
  result := public.read_handbook_section('management', 1, 'en', device_c);
  if result ->> 'error' <> 'device_limit' then raise exception 'Expected device limit, got %', result; end if;
  result := public.read_handbook_section('management', 1, 'en', device_a);
  if result ? 'error' then raise exception 'Known device was refused: %', result; end if;
  result := public.read_handbook_section('management', 2, 'en', device_a);
  if result ->> 'error' <> 'not_available' then raise exception 'Expected not_available, got %', result; end if;
  result := public.read_handbook_section('leadership', 1, 'en', device_a);
  if result ->> 'error' <> 'not_enrolled' then raise exception 'Expected not_enrolled, got %', result; end if;
  if (select count(*) from public.my_enrolments()) <> 1 then raise exception 'Expected one enrolment'; end if;
end;
$$;

reset role;
update public.enrolments set status = 'blocked' where email = 'student@example.test';
set local role authenticated;

do $$
begin
  if public.read_handbook_section('management', 1, 'en', '10000000-0000-4000-8000-00000000000a') ->> 'error' <> 'blocked' then
    raise exception 'Blocked student could still read';
  end if;
end;
$$;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","email":"outsider@example.test"}';
do $$
begin
  if public.read_handbook_section('management', 1, 'en', '20000000-0000-4000-8000-00000000000a') ->> 'error' <> 'not_enrolled' then
    raise exception 'Outsider could read the handbook';
  end if;
end;
$$;

reset role;
do $$
begin
  if (select string_agg(outcome, ',' order by id) from public.handbook_access_log)
     <> 'opened,opened,device_limit,opened,not_available,not_enrolled,blocked,not_enrolled' then
    raise exception 'Unexpected access log: %', (select string_agg(outcome, ',' order by id) from public.handbook_access_log);
  end if;
end;
$$;

rollback;

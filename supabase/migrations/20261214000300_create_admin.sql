-- Admin area: staff whose sign-in email is listed in public.admins manage students,
-- devices and handbook sections through these checked functions. There is no separate password:
-- staff sign in with the same emailed code as students. Browsers never touch the tables directly.
-- Nothing here deletes rows: removing access is a block, and a device reset frees the slots.

create table public.admins (
  email text primary key check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on public.admins from public, anon, authenticated;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.email = lower(btrim(auth.jwt() ->> 'email')));
$$;

create function public.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
end;
$$;

-- Everything the admin page shows, in one call.
create function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'enrolments', coalesce((
      select jsonb_agg(row_to_json(x) order by x.created_at desc) from (
        select e.email, e.course_id, e.full_name, e.status, e.max_devices, e.created_at,
          (select count(*) from public.student_devices d join auth.users u on u.id = d.user_id
            where lower(u.email) = e.email and d.last_seen > now() - interval '12 hours') as active_devices,
          (select max(l.opened_at) from public.handbook_access_log l
            where l.email = e.email and l.course_id = e.course_id and l.outcome = 'opened') as last_opened
        from public.enrolments e
      ) x), '[]'::jsonb),
    'log', coalesce((
      select jsonb_agg(row_to_json(x) order by x.opened_at desc) from (
        select l.opened_at, l.email, l.course_id, l.section_number, l.outcome
        from public.handbook_access_log l order by l.opened_at desc limit 200
      ) x), '[]'::jsonb),
    'sections', coalesce((
      select jsonb_agg(row_to_json(x) order by x.course_id, x.section_number, x.lang) from (
        select s.course_id, s.section_number, s.lang, s.title, char_length(s.body) as length, s.updated_at
        from public.handbook_sections s
      ) x), '[]'::jsonb)
  );
end;
$$;

-- Add a student or update their name, course access or device limit.
create function public.admin_save_enrolment(
  p_email text,
  p_course_id text,
  p_full_name text,
  p_max_devices integer default 2
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  insert into public.enrolments (email, course_id, full_name, max_devices)
  values (lower(btrim(p_email)), p_course_id, btrim(p_full_name), coalesce(p_max_devices, 2))
  on conflict (email, course_id) do update
    set full_name = excluded.full_name, max_devices = excluded.max_devices;
end;
$$;

-- Block or restore a student's access to one course.
create function public.admin_set_status(p_email text, p_course_id text, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.enrolments set status = p_status
    where email = lower(btrim(p_email)) and course_id = p_course_id;
  if not found then
    raise exception 'No such enrolment' using errcode = 'P0002';
  end if;
end;
$$;

-- Free a student's device slots so they can sign in on a new phone or computer straight away.
create function public.admin_reset_devices(p_email text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  perform public.assert_admin();
  update public.student_devices d set last_seen = '-infinity'
    from auth.users u
    where u.id = d.user_id and lower(u.email) = lower(btrim(p_email));
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- Add or replace one handbook section in one language.
create function public.admin_save_section(
  p_course_id text,
  p_section_number integer,
  p_lang text,
  p_title text,
  p_body text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  insert into public.handbook_sections (course_id, section_number, lang, title, body)
  values (p_course_id, p_section_number, p_lang, btrim(p_title), p_body)
  on conflict (course_id, section_number, lang) do update
    set title = excluded.title, body = excluded.body, updated_at = now();
end;
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.assert_admin() from public, anon, authenticated;
revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_save_enrolment(text, text, text, integer) from public, anon;
revoke all on function public.admin_set_status(text, text, text) from public, anon;
revoke all on function public.admin_reset_devices(text) from public, anon;
revoke all on function public.admin_save_section(text, integer, text, text, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_save_enrolment(text, text, text, integer) to authenticated;
grant execute on function public.admin_set_status(text, text, text) to authenticated;
grant execute on function public.admin_reset_devices(text) to authenticated;
grant execute on function public.admin_save_section(text, integer, text, text, text) to authenticated;

-- The first admin. Add more staff with: insert into public.admins (email) values ('name@example.org');
insert into public.admins (email) values ('bilalsadik@as-safinah.org');

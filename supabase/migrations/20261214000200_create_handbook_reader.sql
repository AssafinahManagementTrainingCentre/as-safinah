-- Handbook reader: enrolled students read one section at a time through a checked function.
-- Browsers never read these tables directly. Staff manage rows in the Supabase table editor.

create table public.enrolments (
  email text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  course_id text not null check (course_id in (
    'management', 'leadership', 'engineering', 'it-digital', 'education', 'languages', 'research'
  )),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  status text not null default 'active' check (status in ('active', 'blocked')),
  max_devices smallint not null default 2 check (max_devices between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (email, course_id)
);

create table public.handbook_sections (
  course_id text not null,
  section_number smallint not null check (section_number between 1 and 99),
  lang text not null check (lang in ('en', 'ar', 'tr', 'ru')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  -- Plain text with a small markup subset: "## " headings, "- " list items, blank lines between paragraphs.
  body text not null check (char_length(body) <= 200000),
  updated_at timestamptz not null default now(),
  primary key (course_id, section_number, lang)
);

create table public.student_devices (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id uuid not null,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (user_id, device_id)
);

create table public.handbook_access_log (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  email text not null,
  course_id text not null,
  section_number smallint not null,
  lang text not null,
  device_id uuid not null,
  outcome text not null check (outcome in ('opened', 'not_enrolled', 'blocked', 'device_limit', 'not_available')),
  opened_at timestamptz not null default now()
);

create index handbook_access_log_email_idx on public.handbook_access_log (email, opened_at desc);

alter table public.enrolments enable row level security;
alter table public.handbook_sections enable row level security;
alter table public.student_devices enable row level security;
alter table public.handbook_access_log enable row level security;
revoke all on public.enrolments, public.handbook_sections, public.student_devices, public.handbook_access_log
  from public, anon, authenticated;
revoke all on sequence public.handbook_access_log_id_seq from public, anon, authenticated;

-- A device counts towards the limit while it has opened a section in the last 12 hours.
-- To let a student move to a new device sooner, staff delete their rows in student_devices.
create function public.read_handbook_section(
  p_course_id text,
  p_section_number integer,
  p_lang text,
  p_device_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(btrim(auth.jwt() ->> 'email'));
  enrolment public.enrolments%rowtype;
  v_section public.handbook_sections%rowtype;
  active_devices integer;
  outcome text;
begin
  if v_user_id is null or coalesce(v_email, '') = '' then
    raise exception 'Sign-in required' using errcode = '28000';
  end if;
  if p_device_id is null or p_section_number is null or p_section_number not between 1 and 99
     or p_lang not in ('en', 'ar', 'tr', 'ru') then
    raise exception 'Invalid request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('handbook:' || v_user_id::text, 0));

  select * into enrolment from public.enrolments e
    where e.email = v_email and e.course_id = p_course_id;

  if not found then
    outcome := 'not_enrolled';
  elsif enrolment.status = 'blocked' then
    outcome := 'blocked';
  else
    if not exists (select 1 from public.student_devices d where d.user_id = v_user_id and d.device_id = p_device_id) then
      select count(*) into active_devices from public.student_devices d
        where d.user_id = v_user_id and d.last_seen > now() - interval '12 hours';
      if active_devices >= enrolment.max_devices then
        outcome := 'device_limit';
      end if;
    end if;

    if outcome is null then
      insert into public.student_devices (user_id, device_id) values (v_user_id, p_device_id)
        on conflict on constraint student_devices_pkey do update set last_seen = now();

      select * into v_section from public.handbook_sections s
        where s.course_id = p_course_id and s.section_number = p_section_number
        order by s.lang = p_lang desc, s.lang = 'en' desc, s.lang
        limit 1;
      outcome := case when found then 'opened' else 'not_available' end;
    end if;
  end if;

  insert into public.handbook_access_log (user_id, email, course_id, section_number, lang, device_id, outcome)
  values (v_user_id, v_email, p_course_id, p_section_number, p_lang, p_device_id, outcome);

  if outcome <> 'opened' then
    return jsonb_build_object('error', outcome);
  end if;
  return jsonb_build_object(
    'title', v_section.title,
    'body', v_section.body,
    'lang', v_section.lang,
    'reader', jsonb_build_object('name', enrolment.full_name, 'email', v_email)
  );
end;
$$;

-- The signed-in student's own courses, for the account page.
create function public.my_enrolments()
returns table (course_id text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.course_id, e.status from public.enrolments e
  where e.email = lower(btrim(auth.jwt() ->> 'email'))
  order by e.course_id;
$$;

revoke all on function public.read_handbook_section(text, integer, text, uuid) from public, anon;
revoke all on function public.my_enrolments() from public, anon;
grant execute on function public.read_handbook_section(text, integer, text, uuid) to authenticated;
grant execute on function public.my_enrolments() to authenticated;

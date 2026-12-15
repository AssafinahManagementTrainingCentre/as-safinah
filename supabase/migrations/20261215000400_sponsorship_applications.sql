-- Sponsorship (part or full fee waiver) applications from the #/sponsorship form.
-- Additive only: one new table, one column on contacts, and new functions.
-- The site calls submit_sponsorship with the publishable (anon) key; staff read and update
-- applications through the admin functions, which check public.assert_admin() (migration 000300).

create table public.sponsorship_applications (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.contacts (id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  phone text check (char_length(phone) <= 40),
  location text check (char_length(location) <= 120),
  programme_id text not null check (programme_id in (
    'management', 'leadership', 'engineering', 'it-digital', 'education', 'languages', 'research'
  )),
  amount text not null check (amount in ('part', 'full')),
  contribution text check (char_length(contribution) <= 300),
  situation text not null check (situation in (
    'employed', 'self-employed', 'seeking-work', 'student', 'volunteer', 'other'
  )),
  organisation_name text check (char_length(organisation_name) <= 160),
  reason text not null check (char_length(btrim(reason)) between 1 and 2000),
  plan text not null check (char_length(btrim(plan)) between 1 and 2000),
  lang text not null default 'en' check (lang in ('en', 'ar', 'tr', 'ru')),
  declared_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'reviewing', 'approved-part', 'approved-full', 'declined')),
  staff_note text check (char_length(staff_note) <= 2000),
  created_at timestamptz not null default now()
);

alter table public.sponsorship_applications enable row level security;
revoke all on public.sponsorship_applications from public, anon, authenticated;
create index sponsorship_applications_email_created_at_idx on public.sponsorship_applications (email, created_at desc);
create index sponsorship_applications_created_at_idx on public.sponsorship_applications (created_at desc);

alter table public.contacts
  add column if not exists sponsorship_count integer not null default 0;

create function public.submit_sponsorship(
  p_full_name text,
  p_email text,
  p_phone text,
  p_location text,
  p_programme_id text,
  p_amount text,
  p_contribution text,
  p_situation text,
  p_organisation_name text,
  p_reason text,
  p_plan text,
  p_lang text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(p_email));
  clean_phone text := nullif(btrim(coalesce(p_phone, '')), '');
  clean_location text := nullif(btrim(coalesce(p_location, '')), '');
  found_contact uuid;
  application_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('sponsor:' || normalized_email, 0));
  if (select count(*) from public.sponsorship_applications
      where email = normalized_email and created_at >= now() - interval '1 hour') >= 3 then
    return null;
  end if;
  if (select count(*) from public.sponsorship_applications where created_at >= now() - interval '1 hour') >= 30 then
    return null;
  end if;

  -- One contact row per person: mark an existing one, or start one. contacts.last_source only
  -- allows 'enrolment' or 'enquiry', so a new person is recorded as 'enquiry' with
  -- sponsorship_count 1 and enquiry_count 0.
  update public.contacts c
  set sponsorship_requested = true,
      sponsorship_count = c.sponsorship_count + 1,
      full_name = btrim(p_full_name),
      phone = coalesce(clean_phone, c.phone),
      location = coalesce(clean_location, c.location),
      programme_id = coalesce(c.programme_id, p_programme_id),
      status = case when c.status = 'not-proceeding' then 'new' else c.status end,
      last_seen_at = now()
  where c.email = normalized_email
  returning c.id into found_contact;
  if found_contact is null then
    insert into public.contacts (email, full_name, phone, location, programme_id, sponsorship_requested, last_source, sponsorship_count)
    values (normalized_email, btrim(p_full_name), clean_phone, clean_location, p_programme_id, true, 'enquiry', 1)
    returning id into found_contact;
  end if;

  insert into public.sponsorship_applications (
    contact_id, full_name, email, phone, location, programme_id, amount, contribution,
    situation, organisation_name, reason, plan, lang
  )
  values (
    found_contact, btrim(p_full_name), normalized_email, clean_phone, clean_location, p_programme_id, p_amount,
    nullif(btrim(coalesce(p_contribution, '')), ''), p_situation,
    nullif(btrim(coalesce(p_organisation_name, '')), ''), btrim(p_reason), btrim(p_plan), coalesce(p_lang, 'en')
  )
  returning id into application_id;
  return application_id;
end;
$$;

revoke all on function public.submit_sponsorship(text, text, text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_sponsorship(text, text, text, text, text, text, text, text, text, text, text, text) to anon, authenticated;

create function public.admin_list_sponsorships(p_status text default null)
returns setof public.sponsorship_applications
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select * from public.sponsorship_applications
    where p_status is null or status = p_status
    order by created_at desc;
end;
$$;

create function public.admin_update_sponsorship(p_id uuid, p_status text, p_staff_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.sponsorship_applications
  set status = coalesce(p_status, status),
      staff_note = coalesce(p_staff_note, staff_note)
  where id = p_id;
end;
$$;

revoke all on function public.admin_list_sponsorships(text) from public, anon;
revoke all on function public.admin_update_sponsorship(uuid, text, text) from public, anon;
grant execute on function public.admin_list_sponsorships(text) to authenticated;
grant execute on function public.admin_update_sponsorship(uuid, text, text) to authenticated;

-- Public form intake without the Edge Function: the site's enrolment and enquiry forms call
-- these two functions with the publishable (anon) key. Each submission is also kept tidy in
-- public.contacts, one row per person (merged by email), for staff follow-up and the
-- twice-weekly report. The forms still open an email draft as before.

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  phone text check (char_length(phone) <= 40),
  programme_id text check (programme_id in (
    'management', 'leadership', 'engineering', 'it-digital', 'education', 'languages', 'research'
  )),
  funding_route text check (funding_route in ('organisation', 'self')),
  organisation_name text check (char_length(organisation_name) <= 160),
  sponsorship_requested boolean not null default false,
  status text not null default 'new' check (status in ('new', 'contacted', 'enrolled', 'not-proceeding')),
  last_source text not null check (last_source in ('enrolment', 'enquiry')),
  enrolment_count integer not null default 0,
  enquiry_count integer not null default 0,
  staff_note text check (char_length(staff_note) <= 2000),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.contacts (id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  phone text check (char_length(phone) <= 40),
  topic text not null check (char_length(btrim(topic)) between 1 and 120),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  lang text not null default 'en' check (lang in ('en', 'ar', 'tr', 'ru')),
  status text not null default 'new' check (status in ('new', 'replied', 'closed')),
  created_at timestamptz not null default now()
);

alter table public.applications
  add column contact_id uuid references public.contacts (id) on delete set null,
  add column lang text check (lang in ('en', 'ar', 'tr', 'ru'));

alter table public.contacts enable row level security;
alter table public.enquiries enable row level security;
revoke all on public.contacts, public.enquiries from public, anon, authenticated;

create index enquiries_email_created_at_idx on public.enquiries (email, created_at desc);
create index enquiries_created_at_idx on public.enquiries (created_at desc);
create index applications_created_at_idx on public.applications (created_at desc);

-- Insert or merge the person's contact record; returns its id. Staff-set status is kept,
-- except that a person marked not-proceeding who submits again becomes new.
create function public.upsert_contact(
  p_email text, p_full_name text, p_phone text, p_source text,
  p_programme_id text, p_funding_route text, p_organisation_name text, p_sponsorship boolean
) returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.contacts as c (
    email, full_name, phone, programme_id, funding_route, organisation_name, sponsorship_requested,
    last_source, enrolment_count, enquiry_count
  )
  values (
    p_email, btrim(p_full_name), nullif(btrim(coalesce(p_phone, '')), ''), p_programme_id, p_funding_route,
    nullif(btrim(coalesce(p_organisation_name, '')), ''), coalesce(p_sponsorship, false),
    p_source, (p_source = 'enrolment')::int, (p_source = 'enquiry')::int
  )
  on conflict (email) do update set
    full_name = excluded.full_name,
    phone = coalesce(excluded.phone, c.phone),
    programme_id = coalesce(excluded.programme_id, c.programme_id),
    funding_route = coalesce(excluded.funding_route, c.funding_route),
    organisation_name = case when excluded.funding_route is null then c.organisation_name else excluded.organisation_name end,
    sponsorship_requested = c.sponsorship_requested or excluded.sponsorship_requested,
    last_source = excluded.last_source,
    enrolment_count = c.enrolment_count + excluded.enrolment_count,
    enquiry_count = c.enquiry_count + excluded.enquiry_count,
    status = case when c.status = 'not-proceeding' then 'new' else c.status end,
    last_seen_at = now()
  returning c.id;
$$;

revoke all on function public.upsert_contact(text, text, text, text, text, text, text, boolean) from public, anon, authenticated;

create function public.submit_enrolment(
  p_full_name text,
  p_email text,
  p_programme_id text,
  p_message text,
  p_funding_route text,
  p_organisation_name text,
  p_billing_contact text,
  p_billing_email text,
  p_billing_reference text,
  p_sponsorship_requested boolean,
  p_payment_method text,
  p_payment_note text,
  p_lang text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(p_email));
  application_id uuid;
begin
  if p_funding_route is null then
    raise exception 'funding route required' using errcode = '22023';
  end if;
  -- Site-wide flood limit; the per-email limit is inside record_application.
  if (select count(*) from public.applications where created_at >= now() - interval '1 hour') >= 30 then
    return null;
  end if;

  application_id := public.record_application(
    p_full_name, normalized_email, p_programme_id, p_message,
    md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text),
    p_funding_route, p_organisation_name, p_billing_contact, p_billing_email, p_billing_reference,
    p_sponsorship_requested, p_payment_method, p_payment_note
  );
  if application_id is null then
    return null;
  end if;

  update public.applications
  set lang = coalesce(p_lang, 'en'),
      contact_id = public.upsert_contact(
    normalized_email, p_full_name, null, 'enrolment', p_programme_id, p_funding_route,
    case when p_funding_route = 'organisation' then p_organisation_name end, p_sponsorship_requested
  )
  where id = application_id;
  return application_id;
end;
$$;

create function public.submit_enquiry(
  p_full_name text,
  p_email text,
  p_phone text,
  p_topic text,
  p_message text,
  p_lang text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(p_email));
  enquiry_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('enquire:' || normalized_email, 0));
  if (select count(*) from public.enquiries
      where email = normalized_email and created_at >= now() - interval '1 hour') >= 3 then
    return null;
  end if;
  if (select count(*) from public.enquiries where created_at >= now() - interval '1 hour') >= 30 then
    return null;
  end if;

  insert into public.enquiries (contact_id, full_name, email, phone, topic, message, lang)
  values (
    public.upsert_contact(normalized_email, p_full_name, p_phone, 'enquiry', null, null, null, false),
    btrim(p_full_name), normalized_email, nullif(btrim(coalesce(p_phone, '')), ''),
    btrim(p_topic), btrim(p_message), coalesce(p_lang, 'en')
  )
  returning id into enquiry_id;
  return enquiry_id;
end;
$$;

revoke all on function public.submit_enrolment(text, text, text, text, text, text, text, text, text, boolean, text, text, text) from public;
revoke all on function public.submit_enquiry(text, text, text, text, text, text) from public;
grant execute on function public.submit_enrolment(text, text, text, text, text, text, text, text, text, boolean, text, text, text) to anon, authenticated;
grant execute on function public.submit_enquiry(text, text, text, text, text, text) to anon, authenticated;

-- Staff functions for the admin page; each one checks public.assert_admin() (migration 000300).
create function public.admin_list_contacts(p_status text default null)
returns setof public.contacts
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select * from public.contacts
    where p_status is null or status = p_status
    order by last_seen_at desc;
end;
$$;

create function public.admin_update_contact(p_id uuid, p_status text, p_staff_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.contacts
  set status = coalesce(p_status, status),
      staff_note = coalesce(p_staff_note, staff_note)
  where id = p_id;
end;
$$;

create function public.admin_list_enquiries(p_status text default null)
returns setof public.enquiries
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    select * from public.enquiries
    where p_status is null or status = p_status
    order by created_at desc;
end;
$$;

create function public.admin_set_enquiry_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.enquiries set status = p_status where id = p_id;
end;
$$;

revoke all on function public.admin_list_contacts(text) from public, anon;
revoke all on function public.admin_update_contact(uuid, text, text) from public, anon;
revoke all on function public.admin_list_enquiries(text) from public, anon;
revoke all on function public.admin_set_enquiry_status(uuid, text) from public, anon;
grant execute on function public.admin_list_contacts(text) to authenticated;
grant execute on function public.admin_update_contact(uuid, text, text) to authenticated;
grant execute on function public.admin_list_enquiries(text) to authenticated;
grant execute on function public.admin_set_enquiry_status(uuid, text) to authenticated;

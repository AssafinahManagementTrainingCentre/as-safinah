create table public.applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  programme_id text not null check (programme_id in (
    'management', 'leadership', 'engineering', 'it-digital', 'education', 'languages', 'research'
  )),
  message text check (char_length(message) <= 1000),
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  status text not null default 'received' check (status in ('received', 'reviewed', 'closed')),
  challenge_hash text not null unique check (challenge_hash ~ '^[0-9a-f]{64}$')
);

alter table public.applications enable row level security;
revoke all on public.applications from public, anon, authenticated, service_role;

create index applications_email_created_at_idx on public.applications (email, created_at desc);

create function public.record_application(
  p_full_name text,
  p_email text,
  p_programme_id text,
  p_message text,
  p_challenge_hash text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(p_email));
  application_id uuid;
begin
  -- Serialize checks for the same address so parallel requests share the limit.
  perform pg_advisory_xact_lock(hashtextextended('apply:' || normalized_email, 0));

  if (select count(*) from public.applications
      where email = normalized_email and created_at >= now() - interval '1 hour') >= 3 then
    return null;
  end if;

  insert into public.applications (full_name, email, programme_id, message, consent_at, challenge_hash)
  values (btrim(p_full_name), normalized_email, p_programme_id, nullif(btrim(p_message), ''), now(), p_challenge_hash)
  on conflict (challenge_hash) do nothing
  returning id into application_id;

  return application_id;
end;
$$;

revoke all on function public.record_application(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_application(text, text, text, text, text) to service_role;

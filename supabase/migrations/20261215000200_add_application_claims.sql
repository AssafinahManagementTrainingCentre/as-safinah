create table public.application_claims (
  application_id uuid primary key references public.applications(id) on delete cascade,
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  issued_at timestamptz not null,
  expires_at timestamptz not null check (expires_at > issued_at),
  used_at timestamptz
);

alter table public.application_claims enable row level security;
revoke all on public.application_claims from public, anon, authenticated, service_role;

create function public.issue_application_claim(p_application_id uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  token text;
begin
  -- Lock the application before the claim row in both operations.
  perform 1 from public.applications
  where id = p_application_id and user_id is null and decision_status in ('pending', 'approved')
  for update;
  if not found then return null; end if;

  token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.application_claims (application_id, token_hash, issued_at, expires_at, used_at)
  values (p_application_id, sha256(convert_to(token, 'UTF8')), now(), now() + interval '48 hours', null)
  on conflict (application_id) do update
    set token_hash = excluded.token_hash, issued_at = excluded.issued_at, expires_at = excluded.expires_at,
        used_at = null;
  return token;
end;
$$;

create function public.claim_application(p_token text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  student_id uuid := auth.uid();
  confirmed_email text;
  supplied_hash bytea;
  target_id uuid;
  application public.applications%rowtype;
begin
  if student_id is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;

  select lower(btrim(email)) into confirmed_email
  from auth.users where id = student_id and email_confirmed_at is not null;
  if confirmed_email is null then return false; end if;

  supplied_hash := sha256(convert_to(p_token, 'UTF8'));
  select application_id into target_id from public.application_claims where token_hash = supplied_hash;
  if target_id is null then return false; end if;

  select * into application from public.applications where id = target_id for update;
  if not found or application.user_id is not null or application.email <> confirmed_email or
    application.decision_status not in ('pending', 'approved') then return false;
  end if;

  update public.application_claims set used_at = now()
  where application_id = target_id and token_hash = supplied_hash and used_at is null and expires_at > now();
  if not found then return false; end if;

  update public.applications set user_id = student_id where id = target_id;
  insert into public.profiles (id, display_name) values (student_id, application.full_name)
  on conflict (id) do nothing;
  return true;
end;
$$;

revoke all on function public.issue_application_claim(uuid) from public, anon, authenticated, service_role;
revoke all on function public.claim_application(text) from public, anon, authenticated, service_role;
grant execute on function public.issue_application_claim(uuid) to service_role;
grant execute on function public.claim_application(text) to authenticated;

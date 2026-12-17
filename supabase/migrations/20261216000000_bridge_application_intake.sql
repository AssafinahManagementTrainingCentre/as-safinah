-- Keep existing rows and the longer intake function used by the deployed client.
-- The base applications constraint already restricts programme_id to catalogue IDs.
alter table public.applications drop constraint applications_enrolment_open;

-- The reference and payment functions use the short internal form. Delegate to
-- the existing write path so normalisation, deduplication and rate limits stay shared.
create function public.record_application(
  p_full_name text,
  p_email text,
  p_programme_id text,
  p_message text,
  p_challenge_hash text
) returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.record_application(
    p_full_name, p_email, p_programme_id, p_message, p_challenge_hash,
    null, null, null, null, null, false, null, null
  );
$$;

revoke all on function public.record_application(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.record_application(text, text, text, text, text)
  to service_role;

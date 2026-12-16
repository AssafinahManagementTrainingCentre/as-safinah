create sequence public.application_reference_number_seq as bigint;
revoke all on sequence public.application_reference_number_seq from public, anon, authenticated, service_role;

alter table public.applications add column reference_number bigint;

with ordered as (
  select id, row_number() over (order by created_at, id) as number
  from public.applications
)
update public.applications a
set reference_number = ordered.number
from ordered
where a.id = ordered.id;

select setval(
  'public.application_reference_number_seq',
  coalesce(max(reference_number), 1),
  count(*) > 0
)
from public.applications;

alter sequence public.application_reference_number_seq owned by public.applications.reference_number;
alter table public.applications
  alter column reference_number set default nextval('public.application_reference_number_seq'),
  alter column reference_number set not null,
  add constraint applications_reference_number_unique unique (reference_number),
  add column reference_code text generated always as (
    'AS-' || lpad(reference_number::text, greatest(4, length(reference_number::text)), '0')
  ) stored;

-- Keep the original RPCs available during deployment and for existing callers.
create function public.record_application_with_reference(
  p_full_name text, p_email text, p_programme_id text, p_message text, p_challenge_hash text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved_id uuid;
  result jsonb;
begin
  saved_id := public.record_application(p_full_name, p_email, p_programme_id, p_message, p_challenge_hash);
  select jsonb_build_object('id', a.id, 'reference', a.reference_code)
  into result
  from public.applications a
  where a.id = saved_id;
  return result;
end;
$$;

create function public.claim_application_deliveries_with_reference()
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz, reference_code text
)
language sql security definer set search_path = ''
as $$
  select d.application_id, d.channel, d.lease_token, d.full_name,
         d.email, d.programme_id, d.created_at, a.reference_code
  from public.claim_application_deliveries() d
  join public.applications a on a.id = d.application_id;
$$;

revoke all on function public.record_application_with_reference(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.claim_application_deliveries_with_reference() from public, anon, authenticated;
grant execute on function public.record_application_with_reference(text, text, text, text, text) to service_role;
grant execute on function public.claim_application_deliveries_with_reference() to service_role;

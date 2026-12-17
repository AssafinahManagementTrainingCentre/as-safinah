create table public.application_deliveries (
  application_id uuid not null references public.applications(id) on delete cascade,
  channel text not null check (channel in ('telegram', 'sheets')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_token uuid,
  delivered_at timestamptz,
  primary key (application_id, channel)
);

alter table public.application_deliveries enable row level security;
revoke all on public.application_deliveries from public, anon, authenticated, service_role;
create index application_deliveries_pending_idx on public.application_deliveries (next_attempt_at)
  where delivered_at is null;
create unique index application_deliveries_lease_idx on public.application_deliveries (lease_token)
  where lease_token is not null;

create function public.queue_application_delivery() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.application_deliveries (application_id, channel)
  values (new.id, 'telegram'), (new.id, 'sheets');
  return new;
end;
$$;

create trigger queue_application_delivery
after insert on public.applications
for each row execute function public.queue_application_delivery();
revoke all on function public.queue_application_delivery() from public, anon, authenticated, service_role;

create function public.claim_application_deliveries()
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz
)
language sql security definer set search_path = ''
as $$
  with pending as (
    select d.application_id, d.channel
    from public.application_deliveries d
    where d.delivered_at is null and d.next_attempt_at <= now()
    order by d.next_attempt_at, d.application_id, d.channel
    limit 12 for update skip locked
  ), claimed as (
    update public.application_deliveries d
    set lease_token = gen_random_uuid(), next_attempt_at = now() + interval '2 minutes',
        attempts = d.attempts + 1
    from pending p
    where d.application_id = p.application_id and d.channel = p.channel
    returning d.application_id, d.channel, d.lease_token
  )
  select c.application_id, c.channel, c.lease_token, a.full_name, a.email, a.programme_id, a.created_at
  from claimed c join public.applications a on a.id = c.application_id;
$$;

create function public.finish_application_delivery(p_lease_token uuid, p_delivered boolean, p_retry_after integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.application_deliveries
  set delivered_at = case when p_delivered then now() end,
      next_attempt_at = now() + make_interval(secs => greatest(
        least(3600, greatest(0, coalesce(p_retry_after, 0))),
        30 * (2 ^ least(attempts, 6))::integer
      )),
      lease_token = null
  where lease_token = p_lease_token and delivered_at is null;
  return found;
end;
$$;

revoke all on function public.claim_application_deliveries() from public, anon, authenticated;
revoke all on function public.finish_application_delivery(uuid, boolean, integer) from public, anon, authenticated;
grant execute on function public.claim_application_deliveries() to service_role;
grant execute on function public.finish_application_delivery(uuid, boolean, integer) to service_role;

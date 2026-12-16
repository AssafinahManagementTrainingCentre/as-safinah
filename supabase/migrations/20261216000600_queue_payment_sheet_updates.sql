alter table public.application_deliveries
  drop constraint application_deliveries_channel_check,
  add constraint application_deliveries_channel_check check (channel in ('telegram', 'sheets', 'sheets_payment'));

create function public.queue_payment_sheet_update() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.status = 'paid' then return new; end if;
  insert into public.application_deliveries (application_id, channel)
  values (new.application_id, 'sheets_payment')
  on conflict (application_id, channel) do update
    set attempts = 0, next_attempt_at = now(), lease_token = null, delivered_at = null
    where public.application_deliveries.delivered_at is not null;
  return new;
end;
$$;

create trigger queue_payment_sheet_update
after insert or update of status on public.payments
for each row when (new.status = 'paid')
execute function public.queue_payment_sheet_update();

revoke all on function public.queue_payment_sheet_update() from public, anon, authenticated, service_role;

-- Preserve the old worker's claim API during rollout. Only the new worker can
-- claim payment updates and require an explicit payment acknowledgement.
create function public.claim_application_delivery_batch(p_include_payment boolean)
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz, reference_code text
)
language sql security definer set search_path = ''
as $$
  with pending as (
    select d.application_id, d.channel
    from public.application_deliveries d
    where d.delivered_at is null and d.next_attempt_at <= now()
      and (d.channel <> 'sheets_payment' or (p_include_payment and exists (
        select 1 from public.payments p where p.application_id = d.application_id and p.status = 'paid'
      )))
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
  select c.application_id, c.channel, c.lease_token, a.full_name, a.email, a.programme_id, a.created_at, a.reference_code
  from claimed c join public.applications a on a.id = c.application_id;
$$;

revoke all on function public.claim_application_delivery_batch(boolean)
  from public, anon, authenticated, service_role;

create or replace function public.claim_application_deliveries()
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz
)
language sql security definer set search_path = ''
as $$
  select d.application_id, d.channel, d.lease_token, d.full_name, d.email, d.programme_id, d.created_at
  from public.claim_application_delivery_batch(false) d;
$$;

create function public.claim_application_deliveries_with_payments()
returns table (
  application_id uuid, channel text, lease_token uuid, full_name text,
  email text, programme_id text, created_at timestamptz, reference_code text
)
language sql security definer set search_path = ''
as $$
  select * from public.claim_application_delivery_batch(true);
$$;

revoke all on function public.claim_application_deliveries_with_payments()
  from public, anon, authenticated, service_role;
grant execute on function public.claim_application_deliveries_with_payments() to service_role;

insert into public.application_deliveries (application_id, channel)
select application_id, 'sheets_payment' from public.payments where status = 'paid'
on conflict (application_id, channel) do nothing;

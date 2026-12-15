create function public.grant_paid_course_access(p_application_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  application public.applications%rowtype;
  paid_id uuid;
  granted_id uuid;
begin
  -- Payment confirmation and application claims use the same application lock.
  select * into application from public.applications where id = p_application_id for update;
  if not found or application.user_id is null or application.decision_status <> 'approved' then
    return;
  end if;
  if not exists (
    select 1 from auth.users u where u.id = application.user_id
      and u.email_confirmed_at is not null and lower(btrim(u.email)) = application.email
  ) then
    return;
  end if;

  select id into paid_id from public.payments where application_id = application.id and status = 'paid';
  if not found then return; end if;

  insert into public.enrollments (application_id, payment_id, user_id, course_id, status, granted_at)
  values (application.id, paid_id, application.user_id, application.programme_id, 'active', now())
  on conflict (user_id, course_id) do update
    set application_id = excluded.application_id, payment_id = excluded.payment_id,
        status = 'active', granted_at = excluded.granted_at, expires_at = null, revoked_at = null
    where public.enrollments.status = 'locked'
  returning id into granted_id;

  if granted_id is not null then
    insert into public.audit_logs (action, entity_type, entity_id, metadata)
    values ('course.access_granted', 'enrollment', granted_id,
      jsonb_build_object('application_id', application.id, 'payment_id', paid_id));
  end if;
end;
$$;

create function public.grant_access_after_payment() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.grant_paid_course_access(new.application_id);
  return new;
end;
$$;

create function public.grant_access_after_application_link() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.grant_paid_course_access(new.id);
  return new;
end;
$$;

create trigger grant_access_after_payment
after insert or update of status on public.payments
for each row when (new.status = 'paid')
execute function public.grant_access_after_payment();

create trigger grant_access_after_application_link
after update of user_id, decision_status on public.applications
for each row when (new.user_id is not null and new.decision_status = 'approved')
execute function public.grant_access_after_application_link();

revoke all on function public.grant_paid_course_access(uuid),
  public.grant_access_after_payment(), public.grant_access_after_application_link()
  from public, anon, authenticated, service_role;

create function public.list_student_course_access()
returns table (course_id text)
language sql stable security definer set search_path = ''
as $$
  select e.course_id
  from public.enrollments e
  join public.applications a on a.id = e.application_id
  join public.payments p on p.id = e.payment_id
  join auth.users u on u.id = e.user_id
  where e.user_id = (select auth.uid())
    and u.email_confirmed_at is not null and lower(btrim(u.email)) = a.email
    and a.decision_status = 'approved' and p.status = 'paid'
    and e.status = 'active' and (e.expires_at is null or e.expires_at > now())
  order by e.course_id;
$$;

revoke all on function public.list_student_course_access() from public, anon, authenticated, service_role;
grant execute on function public.list_student_course_access() to authenticated;

-- Recognize previously confirmed payments for applications already linked to a verified account.
select public.grant_paid_course_access(a.id)
from public.applications a join public.payments p on p.application_id = a.id
where a.user_id is not null and a.decision_status = 'approved' and p.status = 'paid';

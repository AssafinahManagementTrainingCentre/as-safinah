-- Keep older bookings on their original sessions, while counting their seats
-- against the corresponding group on the four-group booking page.
create or replace function public.course_seats_taken(p_course_id text) returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer
  from public.applications a
  where a.decision_status = 'approved' and not a.waitlisted
    and (a.programme_id = p_course_id or (
      a.programme_id in ('management-intro-am', 'management-intro-pm')
      and p_course_id = 'management-intro-' || a.gender || '-' || right(a.programme_id, 2)
    ))
    and (a.intro_hold_expires_at > now() or exists (
      select 1 from public.payments p where p.application_id = a.id and p.status = 'paid'
    ));
$$;

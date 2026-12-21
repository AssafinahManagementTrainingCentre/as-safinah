-- One-day "Introduction to Management": book a seat online and pay a fixed booking fee.
-- Two groups of up to 15 people each: morning 9:00-11:30 and afternoon 13:30-16:00. Each group
-- is its own course id so the existing intake, payment quote and Telegram confirmation work unchanged.
-- A booking holds a seat for hold_hours. A paid booking keeps its seat; an unpaid one stops
-- counting once its hold ends, so the seat opens again without a scheduled job.
-- When every seat is taken, new bookings are saved as waiting list entries with no payment quote.

insert into public.courses (id, title, price_minor, currency, accepts_payments)
values
  ('management-intro-am', 'Introduction to Management (morning 9:00-11:30)', 1000, 'USD', true),
  ('management-intro-pm', 'Introduction to Management (afternoon 13:30-16:00)', 1000, 'USD', true)
on conflict (id) do update
  set title = excluded.title, price_minor = excluded.price_minor,
      currency = excluded.currency, accepts_payments = excluded.accepts_payments, updated_at = now();

-- Catalogue IDs are kept by the foreign key to public.courses from now on.
alter table public.applications drop constraint if exists applications_programme_id_check;
alter table public.contacts drop constraint if exists contacts_programme_id_check;
alter table public.contacts
  add constraint contacts_programme_id_fk foreign key (programme_id) references public.courses(id);

create table public.course_sessions (
  course_id text primary key references public.courses(id) on delete cascade,
  starts_at timestamptz,
  ends_at timestamptz check (ends_at is null or starts_at is null or ends_at > starts_at),
  venue text check (venue is null or char_length(btrim(venue)) between 1 and 160),
  seat_limit integer not null check (seat_limit between 1 and 1000),
  hold_hours integer not null default 48 check (hold_hours between 1 and 336),
  updated_at timestamptz not null default now()
);
alter table public.course_sessions enable row level security;
revoke all on public.course_sessions from public, anon, authenticated;

-- Saturday 2 January 2027, Damascus time (UTC+3).
-- Unpaid seats are held for 3 days (72 hours).
insert into public.course_sessions (course_id, starts_at, ends_at, venue, seat_limit, hold_hours)
values
  ('management-intro-am', '2027-01-02 09:00+03', '2027-01-02 11:30+03', 'As Safinah Centre, Aqrabat', 15, 72),
  ('management-intro-pm', '2027-01-02 13:30+03', '2027-01-02 16:00+03', 'As Safinah Centre, Aqrabat', 15, 72)
on conflict (course_id) do nothing;

alter table public.applications add column waitlisted boolean not null default false;

create function public.course_seats_taken(p_course_id text) returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer
  from public.applications a
  join public.course_sessions s on s.course_id = a.programme_id
  where a.programme_id = p_course_id
    and a.decision_status = 'approved'
    and not a.waitlisted
    and (
      exists (select 1 from public.payments p where p.application_id = a.id and p.status = 'paid')
      or a.created_at > now() - make_interval(hours => s.hold_hours)
    );
$$;
revoke all on function public.course_seats_taken(text) from public, anon, authenticated, service_role;

-- Public: what the booking page shows. No personal data leaves this function.
create function public.course_booking_status(p_course_id text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'courseId', s.course_id,
    'startsAt', s.starts_at,
    'endsAt', s.ends_at,
    'venue', s.venue,
    'seatLimit', s.seat_limit,
    'seatsLeft', greatest(s.seat_limit - public.course_seats_taken(s.course_id), 0),
    'holdHours', s.hold_hours,
    'amountMinor', c.price_minor,
    'currency', c.currency
  )
  from public.course_sessions s
  join public.courses c on c.id = s.course_id
  where s.course_id = p_course_id;
$$;
revoke all on function public.course_booking_status(text) from public;
grant execute on function public.course_booking_status(text) to anon, authenticated, service_role;

-- Runs after snapshot_application_price (triggers fire in name order).
create function public.hold_course_seat() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  session public.course_sessions%rowtype;
begin
  -- Bookings for the same course wait here one at a time, so two people never get the last seat.
  select * into session from public.course_sessions where course_id = new.programme_id for update;
  if not found then return new; end if;
  -- Once the group has started, or every seat is held or paid, the booking joins the waiting list.
  if (session.starts_at is not null and now() >= session.starts_at)
    or public.course_seats_taken(new.programme_id) >= session.seat_limit then
    new.waitlisted := true;
    new.expected_amount_minor := null;
    new.expected_currency := null;
  end if;
  return new;
end;
$$;
revoke all on function public.hold_course_seat() from public, anon, authenticated, service_role;

create trigger zz_hold_course_seat
before insert on public.applications
for each row execute function public.hold_course_seat();

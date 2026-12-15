-- Public course identifiers are shared with the existing catalogue and application RPC.
create table public.courses (
  id text primary key,
  title text not null,
  price_minor bigint,
  currency text,
  accepts_payments boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (price_minor is null and currency is null and not accepts_payments)
    or (price_minor is not null and price_minor > 0 and currency is not null and currency ~ '^[A-Z]{3}$')
  )
);

insert into public.courses (id, title) values
  ('management', 'Management'),
  ('leadership', 'Leadership'),
  ('engineering', 'Engineering'),
  ('it-digital', 'IT & Digital Transformation'),
  ('education', 'Education'),
  ('languages', 'Languages'),
  ('research', 'Research & Development');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_memberships (
  id uuid primary key default gen_random_uuid(),
  telegram_user_id bigint not null unique check (telegram_user_id > 0),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
  is_active boolean not null default true,
  can_confirm_payments boolean not null default false,
  can_revoke_access boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.applications
  add column user_id uuid references auth.users(id),
  add column decision_status text not null default 'pending'
    check (decision_status in ('pending', 'approved', 'rejected', 'cancelled')),
  add column expected_amount_minor bigint,
  add column expected_currency text,
  add column updated_at timestamptz not null default now(),
  add constraint applications_course_fk foreign key (programme_id) references public.courses(id),
  add constraint applications_quote_check check (
    (expected_amount_minor is null and expected_currency is null)
    or (expected_amount_minor is not null and expected_amount_minor > 0 and
        expected_currency is not null and expected_currency ~ '^[A-Z]{3}$')
  ),
  add constraint applications_quote_key unique (id, expected_amount_minor, expected_currency),
  add constraint applications_owner_course_key unique (id, user_id, programme_id),
  add constraint applications_decision_key unique (id, decision_status);

-- Existing admissions and reporting statuses are preserved. Auto-approval applies to new submissions only.
alter table public.applications alter column decision_status set default 'approved';
create index applications_user_id_idx on public.applications (user_id) where user_id is not null;

create function public.snapshot_application_price() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select c.price_minor, c.currency
    into new.expected_amount_minor, new.expected_currency
  from public.courses c
  where c.id = new.programme_id and c.accepts_payments;
  return new;
end;
$$;

create trigger snapshot_application_price
before insert on public.applications
for each row execute function public.snapshot_application_price();

create function public.keep_application_price_snapshot() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.expected_amount_minor is not null and
    (new.expected_amount_minor, new.expected_currency, new.programme_id) is distinct from
    (old.expected_amount_minor, old.expected_currency, old.programme_id) then
    raise check_violation using message = 'The quoted price and course of an existing application cannot be changed';
  end if;
  return new;
end;
$$;

create trigger keep_application_price_snapshot
before update of expected_amount_minor, expected_currency, programme_id on public.applications
for each row execute function public.keep_application_price_snapshot();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id),
  method text not null check (method in ('cash', 'sham_cash')),
  status text not null default 'under_review'
    check (status in ('unpaid', 'under_review', 'paid', 'rejected', 'refunded', 'reversed')),
  amount_minor bigint check (amount_minor > 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  transaction_reference text check (char_length(transaction_reference) between 1 and 120 and
    transaction_reference = btrim(transaction_reference)),
  confirmed_by uuid references public.admin_memberships(id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  counts_as_paid boolean generated always as (status = 'paid') stored,
  verified_amount_minor bigint generated always as (
    case when status in ('paid', 'refunded', 'reversed') then amount_minor end
  ) stored,
  verified_currency text generated always as (
    case when status in ('paid', 'refunded', 'reversed') then currency end
  ) stored,
  constraint payments_confirmed_fields_check check (
    status not in ('paid', 'refunded', 'reversed') or (
      amount_minor is not null and currency is not null and
      confirmed_by is not null and confirmed_at is not null and
      (method = 'cash' or transaction_reference is not null)
    )
  ),
  constraint payments_match_application_quote foreign key (application_id, verified_amount_minor, verified_currency)
    references public.applications(id, expected_amount_minor, expected_currency),
  constraint payments_application_key unique (id, application_id),
  constraint payments_active_key unique (id, counts_as_paid)
);

create index payments_application_idx on public.payments (application_id);
create unique index payments_one_paid_per_application_idx
  on public.payments (application_id) where status = 'paid';
create unique index payments_sham_cash_reference_idx
  on public.payments (lower(transaction_reference))
  where method = 'sham_cash' and status in ('paid', 'refunded', 'reversed');

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  payment_id uuid not null,
  user_id uuid not null,
  course_id text not null,
  status text not null default 'locked' check (status in ('locked', 'active', 'revoked', 'expired')),
  granted_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  required_paid boolean generated always as (case when status = 'active' then true end) stored,
  required_decision text generated always as (case when status = 'active' then 'approved' end) stored,
  constraint enrollments_user_course_unique unique (user_id, course_id),
  constraint enrollments_owner_course_fk foreign key (application_id, user_id, course_id)
    references public.applications(id, user_id, programme_id),
  constraint enrollments_payment_application_fk foreign key (payment_id, application_id)
    references public.payments(id, application_id),
  constraint enrollments_active_payment_fk foreign key (payment_id, required_paid)
    references public.payments(id, counts_as_paid),
  constraint enrollments_active_application_fk foreign key (application_id, required_decision)
    references public.applications(id, decision_status),
  check (status <> 'active' or (granted_at is not null and revoked_at is null)),
  check (status <> 'revoked' or revoked_at is not null),
  check (expires_at is null or (granted_at is not null and expires_at > granted_at))
);

create index enrollments_application_idx on public.enrollments (application_id);
create index enrollments_payment_idx on public.enrollments (payment_id);

create function public.require_confirmed_enrollment_email() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'active' and not exists (
    select 1
    from public.applications a
    join auth.users u on u.id = a.user_id
    where a.id = new.application_id and u.id = new.user_id
      and u.email_confirmed_at is not null and lower(btrim(u.email)) = a.email
  ) then
    raise check_violation using message = 'Active enrollment requires a linked account with matching confirmed email';
  end if;
  return new;
end;
$$;

create trigger require_confirmed_enrollment_email
before insert or update of status, application_id, user_id on public.enrollments
for each row execute function public.require_confirmed_enrollment_email();

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.admin_memberships(id),
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  operation_key text unique,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at);

create function public.touch_admissions_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch_applications_updated_at before update on public.applications
  for each row execute function public.touch_admissions_updated_at();
create trigger touch_courses_updated_at before update on public.courses
  for each row execute function public.touch_admissions_updated_at();
create trigger touch_profiles_updated_at before update on public.profiles
  for each row execute function public.touch_admissions_updated_at();
create trigger touch_payments_updated_at before update on public.payments
  for each row execute function public.touch_admissions_updated_at();
create trigger touch_enrollments_updated_at before update on public.enrollments
  for each row execute function public.touch_admissions_updated_at();

alter table public.courses enable row level security;
alter table public.profiles enable row level security;
alter table public.admin_memberships enable row level security;
alter table public.payments enable row level security;
alter table public.enrollments enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.courses, public.profiles, public.admin_memberships, public.payments,
  public.enrollments, public.audit_logs from public, anon, authenticated, service_role;
revoke all on sequence public.audit_logs_id_seq from public, anon, authenticated, service_role;
revoke all on function public.snapshot_application_price() from public, anon, authenticated, service_role;
revoke all on function public.keep_application_price_snapshot() from public, anon, authenticated, service_role;
revoke all on function public.require_confirmed_enrollment_email() from public, anon, authenticated, service_role;
revoke all on function public.touch_admissions_updated_at() from public, anon, authenticated, service_role;

-- The future student cabinet can read only its own approved fields; writes require server-side operations.
grant select (id, display_name, created_at, updated_at) on public.profiles to authenticated;
grant select (id, user_id, reference_code, programme_id, decision_status, expected_amount_minor,
  expected_currency, created_at, updated_at) on public.applications to authenticated;
grant select (id, application_id, method, amount_minor, currency, status, confirmed_at, created_at, updated_at)
  on public.payments to authenticated;
grant select (id, user_id, application_id, course_id, status, granted_at, expires_at, revoked_at, updated_at)
  on public.enrollments to authenticated;

create policy profiles_read_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy applications_read_linked on public.applications for select to authenticated
  using (user_id = (select auth.uid()));
create policy payments_read_linked on public.payments for select to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = application_id and a.user_id = (select auth.uid())
  ));
create policy enrollments_read_own on public.enrollments for select to authenticated
  using (user_id = (select auth.uid()));

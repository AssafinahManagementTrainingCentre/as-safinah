-- Automatic email replies to registrations and enquiries.
-- Every new registration (public.applications) and enquiry (public.enquiries)
-- is copied into public.reply_queue by a trigger. The send-replies Edge Function, called every minute
-- by pg_cron, writes the reply in the person's language and sends it from the centre's mailbox.
-- Enquiries that match the questions page get those answers; the rest are marked as needing a
-- personal reply and the centre gets an alert email. Staff see everything on the admin page.
-- While reply_settings.live is false (the default), every email goes to the test address instead.
-- Additive only: nothing here drops or deletes.

create table public.reply_settings (
  id boolean primary key default true check (id),
  live boolean not null default false,
  test_recipient text not null default 'bilalsadik@as-safinah.org',
  alert_email text not null default 'bilalsadik@as-safinah.org',
  reply_to text not null default 'bilalsadik@as-safinah.org',
  updated_at timestamptz not null default now(),
  updated_by text
);
insert into public.reply_settings default values;

alter table public.reply_settings enable row level security;
revoke all on public.reply_settings from public, anon, authenticated;

create table public.reply_queue (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('registration', 'enquiry')),
  source_id text not null,
  payload jsonb not null,
  send_status text not null default 'new' check (send_status in ('new', 'sending', 'sent', 'failed')),
  attempts integer not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  sent_to text,
  subject text,
  body text,
  faq_ids integer[] not null default '{}',
  needs_reply boolean not null default false,
  answered_at timestamptz,
  answered_by text,
  last_error text,
  created_at timestamptz not null default now(),
  unique (kind, source_id)
);
create index reply_queue_waiting on public.reply_queue (created_at) where send_status in ('new', 'failed', 'sending');

alter table public.reply_queue enable row level security;
revoke all on public.reply_queue from public, anon, authenticated;

-- Queue a reply for a new row of the table the trigger sits on.
create function public.queue_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(new);
begin
  insert into public.reply_queue (kind, source_id, payload)
  values (tg_argv[0], coalesce(row_data ->> 'id', gen_random_uuid()::text), row_data - 'challenge_hash')
  on conflict (kind, source_id) do nothing;
  return new;
end;
$$;
revoke all on function public.queue_reply() from public, anon, authenticated;

create trigger applications_queue_reply
after insert on public.applications
for each row execute function public.queue_reply('registration');

-- public.enquiries comes from 20261214000500_form_intake_and_contacts.sql.
create trigger enquiries_queue_reply
after insert on public.enquiries
for each row execute function public.queue_reply('enquiry');

-- Sender only (service role): settings, claim a batch, record the result.
create function public.reply_settings_for_sender()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('live', s.live, 'test_recipient', s.test_recipient, 'alert_email', s.alert_email, 'reply_to', s.reply_to)
  from public.reply_settings s;
$$;

-- Rows are re-read from their source table when claimed, because the intake functions fill in
-- some columns (such as lang) just after the insert. At most three replies a day go to one address.
create function public.claim_replies(p_limit integer default 10)
returns setof public.reply_queue
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reply_queue q
  set send_status = 'failed', attempts = 3, last_error = 'daily_limit', needs_reply = true
  where q.send_status = 'new'
    and (select count(*) from public.reply_queue s
         where s.send_status = 'sent' and s.sent_at > now() - interval '24 hours'
           and lower(s.payload ->> 'email') = lower(q.payload ->> 'email')) >= 3;

  return query
  update public.reply_queue q
  set send_status = 'sending', claimed_at = now(), attempts = q.attempts + 1,
      payload = coalesce(
        case q.kind
          when 'registration' then (select to_jsonb(a) - 'challenge_hash' from public.applications a where a.id::text = q.source_id)
          when 'enquiry' then (select to_jsonb(e) from public.enquiries e where e.id::text = q.source_id)
        end,
        q.payload)
  where q.id in (
    select w.id from public.reply_queue w
    where w.send_status = 'new'
      or (w.send_status = 'failed' and w.attempts < 3 and w.claimed_at < now() - interval '10 minutes')
      -- A run that died mid-send: try again later.
      or (w.send_status = 'sending' and w.attempts < 3 and w.claimed_at < now() - interval '30 minutes')
    order by w.created_at
    limit least(greatest(p_limit, 1), 50)
    for update skip locked
  )
  returning q.*;
end;
$$;

create function public.finish_reply(
  p_id uuid,
  p_ok boolean,
  p_to text,
  p_subject text,
  p_body text,
  p_faq_ids integer[],
  p_needs_reply boolean,
  p_error text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  done public.reply_queue;
begin
  update public.reply_queue
  set send_status = case when p_ok then 'sent' else 'failed' end,
      sent_at = case when p_ok then now() else sent_at end,
      sent_to = coalesce(p_to, sent_to),
      subject = coalesce(p_subject, subject),
      body = coalesce(p_body, body),
      faq_ids = coalesce(p_faq_ids, '{}'),
      needs_reply = p_needs_reply,
      last_error = case when p_ok then null else left(p_error, 300) end
  where id = p_id
  returning * into done;
  -- An enquiry answered from the questions page counts as replied in the reports.
  if p_ok and not p_needs_reply and done.kind = 'enquiry' then
    update public.enquiries set status = 'replied' where id::text = done.source_id and status = 'new';
  end if;
end;
$$;

revoke all on function public.reply_settings_for_sender() from public, anon, authenticated;
revoke all on function public.claim_replies(integer) from public, anon, authenticated;
revoke all on function public.finish_reply(uuid, boolean, text, text, text, integer[], boolean, text) from public, anon, authenticated;
grant execute on function public.reply_settings_for_sender() to service_role;
grant execute on function public.claim_replies(integer) to service_role;
grant execute on function public.finish_reply(uuid, boolean, text, text, text, integer[], boolean, text) to service_role;

-- Admin page: the latest replies, settings, and actions.
create function public.admin_replies(p_limit integer default 100)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'settings', (select jsonb_build_object('live', s.live, 'test_recipient', s.test_recipient, 'alert_email', s.alert_email, 'updated_at', s.updated_at) from public.reply_settings s),
    'counts', (select jsonb_build_object(
      'waiting', count(*) filter (where q.needs_reply and q.answered_at is null),
      'sent', count(*) filter (where q.send_status = 'sent'),
      'failed', count(*) filter (where q.send_status = 'failed'),
      'queued', count(*) filter (where q.send_status in ('new', 'sending'))) from public.reply_queue q),
    'replies', coalesce((
      select jsonb_agg(row_to_json(x) order by x.waiting desc, x.created_at desc) from (
        select q.id, q.kind, q.created_at, q.send_status, q.sent_at, q.sent_to, q.subject, q.body, q.faq_ids,
          q.needs_reply, q.answered_at, q.answered_by, q.last_error,
          (q.needs_reply and q.answered_at is null) as waiting,
          q.payload ->> 'email' as email,
          coalesce(q.payload ->> 'full_name', q.payload ->> 'name') as full_name,
          coalesce(q.payload ->> 'lang', q.payload ->> 'language') as lang,
          q.payload ->> 'topic' as topic,
          q.payload ->> 'message' as message
        from public.reply_queue q
        order by (q.needs_reply and q.answered_at is null) desc, q.created_at desc
        limit least(greatest(p_limit, 1), 500)
      ) x), '[]'::jsonb)
  );
end;
$$;

create function public.admin_mark_reply_answered(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.reply_queue
  set answered_at = now(), answered_by = lower(btrim(auth.jwt() ->> 'email'))
  where id = p_id and answered_at is null;
  update public.enquiries e set status = 'replied'
  from public.reply_queue q
  where q.id = p_id and q.kind = 'enquiry' and e.id::text = q.source_id and e.status = 'new';
end;
$$;

-- Turn sending to students on (true) or back to test mode (false).
create function public.admin_set_replies_live(p_live boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.reply_settings
  set live = p_live, updated_at = now(), updated_by = lower(btrim(auth.jwt() ->> 'email'));
end;
$$;

-- Send a failed reply again on the next run.
create function public.admin_retry_reply(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.reply_queue set send_status = 'new', attempts = 0, last_error = null
  where id = p_id and send_status = 'failed';
end;
$$;

revoke all on function public.admin_replies(integer) from public, anon;
revoke all on function public.admin_mark_reply_answered(uuid) from public, anon;
revoke all on function public.admin_set_replies_live(boolean) from public, anon;
revoke all on function public.admin_retry_reply(uuid) from public, anon;
grant execute on function public.admin_replies(integer) to authenticated;
grant execute on function public.admin_mark_reply_answered(uuid) to authenticated;
grant execute on function public.admin_set_replies_live(boolean) to authenticated;
grant execute on function public.admin_retry_reply(uuid) to authenticated;

-- Every minute, wake the sender, but only when something is waiting.
-- The function URL is this project's; the function itself only sends what is already queued.
create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.schedule(
  'send-replies',
  '* * * * *',
  $cron$
  select net.http_post(
    url := 'https://hzgezvavyjxkoxdoellr.supabase.co/functions/v1/send-replies',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
  where exists (
    select 1 from public.reply_queue w
    where w.send_status = 'new'
      or (w.send_status = 'failed' and w.attempts < 3 and w.claimed_at < now() - interval '10 minutes')
      or (w.send_status = 'sending' and w.attempts < 3 and w.claimed_at < now() - interval '30 minutes')
  );
  $cron$
);

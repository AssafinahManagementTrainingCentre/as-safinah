-- Replies wait for the centre's approval before anything is sent to a student (Bilal, 21 Dec 2026).
-- The sender writes the reply as a draft and emails the centre; the reply goes out only after
-- "Approve and send" on the admin page. Alerts to the centre itself are not held.
-- Additive only: new columns, replaced functions, two new functions.

alter table public.reply_settings
  add column if not exists require_approval boolean not null default true;

alter table public.reply_queue
  add column if not exists approval text check (approval in ('waiting', 'approved')),
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by text;

create or replace function public.reply_settings_for_sender()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('live', s.live, 'test_recipient', s.test_recipient, 'alert_email', s.alert_email,
    'reply_to', s.reply_to, 'require_approval', s.require_approval)
  from public.reply_settings s;
$$;

-- Same as before, except drafts waiting for approval are never claimed.
create or replace function public.claim_replies(p_limit integer default 10)
returns setof public.reply_queue
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reply_queue q
  set send_status = 'failed', attempts = 3, last_error = 'daily_limit', needs_reply = true
  where q.send_status = 'new'
    and q.approval is distinct from 'waiting'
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
    where w.approval is distinct from 'waiting'
      and (w.send_status = 'new'
        or (w.send_status = 'failed' and w.attempts < 3 and w.claimed_at < now() - interval '10 minutes')
        -- A run that died mid-send: try again later.
        or (w.send_status = 'sending' and w.attempts < 3 and w.claimed_at < now() - interval '30 minutes'))
    order by w.created_at
    limit least(greatest(p_limit, 1), 50)
    for update skip locked
  )
  returning q.*;
end;
$$;

-- Sender: keep the composed reply as a draft until the centre approves it.
create function public.hold_reply(
  p_id uuid,
  p_subject text,
  p_body text,
  p_faq_ids integer[],
  p_needs_reply boolean
) returns void
language sql
security definer
set search_path = ''
as $$
  update public.reply_queue
  set approval = 'waiting', send_status = 'new', attempts = 0, claimed_at = null, last_error = null,
      subject = p_subject, body = p_body, faq_ids = coalesce(p_faq_ids, '{}'), needs_reply = p_needs_reply
  where id = p_id;
$$;

revoke all on function public.hold_reply(uuid, text, text, integer[], boolean) from public, anon, authenticated;
grant execute on function public.hold_reply(uuid, text, text, integer[], boolean) to service_role;

-- Admin: approve a draft; the sender sends it on its next run (within a minute).
create function public.admin_approve_reply(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.reply_queue
  set approval = 'approved', approved_at = now(), approved_by = lower(btrim(auth.jwt() ->> 'email')),
      send_status = 'new', attempts = 0, last_error = null
  where id = p_id and approval = 'waiting';
end;
$$;

revoke all on function public.admin_approve_reply(uuid) from public, anon;
grant execute on function public.admin_approve_reply(uuid) to authenticated;

create or replace function public.admin_replies(p_limit integer default 100)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'settings', (select jsonb_build_object('live', s.live, 'test_recipient', s.test_recipient, 'alert_email', s.alert_email,
      'require_approval', s.require_approval, 'updated_at', s.updated_at) from public.reply_settings s),
    'counts', (select jsonb_build_object(
      'to_approve', count(*) filter (where q.approval = 'waiting'),
      'waiting', count(*) filter (where q.needs_reply and q.answered_at is null),
      'sent', count(*) filter (where q.send_status = 'sent'),
      'failed', count(*) filter (where q.send_status = 'failed'),
      'queued', count(*) filter (where q.send_status in ('new', 'sending') and q.approval is distinct from 'waiting')) from public.reply_queue q),
    'replies', coalesce((
      select jsonb_agg(row_to_json(x) order by x.to_approve desc, x.waiting desc, x.created_at desc) from (
        select q.id, q.kind, q.created_at, q.send_status, q.sent_at, q.sent_to, q.subject, q.body, q.faq_ids,
          q.needs_reply, q.answered_at, q.answered_by, q.last_error, q.approval, q.approved_at, q.approved_by,
          (q.approval = 'waiting') as to_approve,
          (q.needs_reply and q.answered_at is null) as waiting,
          q.payload ->> 'email' as email,
          coalesce(q.payload ->> 'full_name', q.payload ->> 'name') as full_name,
          coalesce(q.payload ->> 'lang', q.payload ->> 'language') as lang,
          q.payload ->> 'topic' as topic,
          q.payload ->> 'programme_id' as programme_id,
          q.payload ->> 'message' as message
        from public.reply_queue q
        order by (q.approval = 'waiting') desc, (q.needs_reply and q.answered_at is null) desc, q.created_at desc
        limit least(greatest(p_limit, 1), 500)
      ) x), '[]'::jsonb)
  );
end;
$$;

alter table public.admin_memberships
  add column can_issue_claims boolean not null default false;

create function public.store_application_claim(p_application_id uuid, p_token_hash bytea) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  -- Keep the same lock order as claim_application.
  perform 1 from public.applications
  where id = p_application_id and user_id is null and decision_status in ('pending', 'approved')
  for update;
  if not found then return false; end if;

  insert into public.application_claims (application_id, token_hash, issued_at, expires_at, used_at)
  values (p_application_id, p_token_hash, now(), now() + interval '48 hours', null)
  on conflict (application_id) do update
    set token_hash = excluded.token_hash, issued_at = excluded.issued_at,
        expires_at = excluded.expires_at, used_at = null;
  return true;
end;
$$;

revoke all on function public.store_application_claim(uuid, bytea)
  from public, anon, authenticated, service_role;

create or replace function public.issue_application_claim(p_application_id uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if public.store_application_claim(p_application_id, sha256(convert_to(token, 'UTF8'))) then
    return token;
  end if;
  return null;
end;
$$;

create function public.telegram_student_access(
  p_telegram_user_id bigint, p_step text, p_reference text default null,
  p_update_id bigint default null, p_token_hash text default null, p_enrollment_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  operator public.admin_memberships%rowtype;
  application public.applications%rowtype;
  enrollment public.enrollments%rowtype;
  invite_operation text;
  invite_hash bytea;
begin
  select * into operator from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active for share;
  if not found or not (operator.can_issue_claims or operator.can_revoke_access)
    or (p_step = 'invite' and not operator.can_issue_claims)
    or (p_step in ('preview_revoke', 'revoke') and not operator.can_revoke_access)
  then
    return jsonb_build_object('status', 'forbidden');
  end if;

  if p_step = 'revoke' then
    select * into enrollment from public.enrollments where id = p_enrollment_id for update;
    if not found then return jsonb_build_object('status', 'no_access'); end if;
    select * into application from public.applications where id = enrollment.application_id;
    if enrollment.status <> 'active' or enrollment.expires_at <= now() then
      return jsonb_build_object('status', 'no_access', 'reference', application.reference_code);
    end if;
    update public.enrollments set status = 'revoked', revoked_at = now() where id = enrollment.id;
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (operator.id, 'course.access_revoked', 'enrollment', enrollment.id,
      jsonb_build_object('reference', application.reference_code, 'channel', 'telegram'));
    return jsonb_build_object('status', 'revoked', 'reference', application.reference_code);
  end if;

  select * into application from public.applications where reference_code = p_reference;
  if not found then return jsonb_build_object('status', 'not_found'); end if;

  if p_step = 'invite' then
    if p_update_id is null or p_update_id < 0 or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
      return jsonb_build_object('status', 'invalid');
    end if;
    select * into application from public.applications where id = application.id for update;
    if not found or application.user_id is not null or application.decision_status not in ('pending', 'approved') then
      return jsonb_build_object('status', 'not_invitable', 'reference', p_reference);
    end if;
    invite_operation := 'telegram-invitation:' || p_update_id::text;
    invite_hash := decode(p_token_hash, 'hex');
    if exists (select 1 from public.audit_logs where operation_key = invite_operation) then
      if not exists (select 1 from public.application_claims c where c.application_id = application.id
          and c.token_hash = invite_hash and c.used_at is null and c.expires_at > now()) then
        return jsonb_build_object('status', 'invitation_unavailable', 'reference', p_reference);
      end if;
    else
      if not public.store_application_claim(application.id, invite_hash) then
        return jsonb_build_object('status', 'not_invitable', 'reference', p_reference);
      end if;
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, operation_key, metadata)
      values (operator.id, 'application.invitation_issued', 'application', application.id, invite_operation,
        jsonb_build_object('reference', p_reference, 'channel', 'telegram'));
    end if;
    return jsonb_build_object('status', 'invitation', 'reference', p_reference);
  end if;

  select * into enrollment from public.enrollments
  where user_id = application.user_id and course_id = application.programme_id
    and status = 'active' and (expires_at is null or expires_at > now());

  if p_step = 'preview_revoke' then
    if not found then return jsonb_build_object('status', 'no_access', 'reference', p_reference); end if;
    return jsonb_build_object('status', 'preview_revoke', 'reference', p_reference, 'enrollmentId', enrollment.id);
  end if;
  if p_step = 'menu' then
    return jsonb_build_object('status', 'menu', 'reference', p_reference,
      'canInvite', operator.can_issue_claims and application.user_id is null and application.decision_status in ('pending', 'approved'),
      'canRevoke', operator.can_revoke_access and enrollment.id is not null);
  end if;
  return jsonb_build_object('status', 'invalid');
end;
$$;

revoke all on function public.telegram_student_access(bigint, text, text, bigint, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.telegram_student_access(bigint, text, text, bigint, text, uuid) to service_role;

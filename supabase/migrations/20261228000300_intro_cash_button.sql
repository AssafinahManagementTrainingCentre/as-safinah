begin;
create or replace function public.telegram_intro_booking(
  p_telegram_user_id bigint, p_reference text, p_action text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  booking public.applications%rowtype;
  receipt text;
  result text;
begin
  if not exists (select 1 from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active and can_confirm_payments) then
    return jsonb_build_object('status','forbidden');
  end if;
  select * into booking from public.applications where reference_code = p_reference for update;
  if not found then return jsonb_build_object('status','not_found'); end if;
  if booking.programme_id not in ('management-intro-am','management-intro-pm',
    'management-intro-male-am','management-intro-male-pm','management-intro-female-am','management-intro-female-pm') then
    return jsonb_build_object('status','not_required');
  end if;
  if booking.decision_status <> 'approved' or booking.expected_currency is distinct from 'USD'
    or booking.expected_amount_minor is distinct from 1000 then
    return jsonb_build_object('status','not_ready');
  end if;
  if booking.payment_method is null or booking.payment_method not in ('cash','sham-cash') then
    return jsonb_build_object('status','not_ready');
  end if;
  receipt := 'CASH-' || booking.reference_code;
  if exists (select 1 from public.payments where application_id = booking.id and status = 'paid') then
    if exists (select 1 from public.payments where application_id = booking.id and status = 'paid'
      and method = 'cash' and transaction_reference = receipt) then
      return jsonb_build_object('status','already_confirmed','receipt',receipt);
    end if;
    return jsonb_build_object('status','already_paid');
  end if;
  if booking.intro_hold_expires_at is null or booking.intro_hold_expires_at <= now() then
    return jsonb_build_object('status','booking_expired');
  end if;
  if p_action = 'menu' then
    return jsonb_build_object('status','ready','method',booking.payment_method,
      'deadline',to_char(booking.intro_hold_expires_at at time zone 'Asia/Damascus','YYYY-MM-DD HH24:MI'));
  end if;
  if booking.payment_method <> 'cash' then return jsonb_build_object('status','not_cash'); end if;
  if p_action = 'preview' then
    return jsonb_build_object('status','preview','receipt',receipt);
  end if;
  if p_action = 'confirm' then
    result := public.confirm_intro_payment(p_telegram_user_id, booking.reference_code, 1000, 'USD', receipt, 'cash');
    return jsonb_build_object('status',result,'receipt',receipt);
  end if;
  return jsonb_build_object('status','invalid');
end;
$$;
revoke all on function public.telegram_intro_booking(bigint,text,text) from public, anon, authenticated;
grant execute on function public.telegram_intro_booking(bigint,text,text) to service_role;
commit;

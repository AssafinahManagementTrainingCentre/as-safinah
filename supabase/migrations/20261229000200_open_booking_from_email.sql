create or replace function public.open_telegram_intro_booking(p_telegram_user_id bigint, p_reference text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  booking public.applications%rowtype;
begin
  if not exists (select 1 from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active and can_confirm_payments) then
    return jsonb_build_object('status','forbidden');
  end if;
  select * into booking from public.applications where reference_code = p_reference;
  if not found or booking.programme_id not in ('management-intro-am','management-intro-pm',
    'management-intro-male-am','management-intro-male-pm','management-intro-female-am','management-intro-female-pm') then
    return jsonb_build_object('status','not_found');
  end if;
  if booking.waitlisted then return jsonb_build_object('status','waitlisted'); end if;
  if booking.decision_status = 'pending' then
    return jsonb_build_object('status','pending','method',booking.payment_method);
  end if;
  if exists (select 1 from public.payments where application_id = booking.id and status = 'paid') then
    return public.telegram_intro_booking(p_telegram_user_id,p_reference,'confirmation');
  end if;
  return public.telegram_intro_booking(p_telegram_user_id,p_reference,'menu');
end;
$$;
revoke all on function public.open_telegram_intro_booking(bigint,text) from public, anon, authenticated;
grant execute on function public.open_telegram_intro_booking(bigint,text) to service_role;

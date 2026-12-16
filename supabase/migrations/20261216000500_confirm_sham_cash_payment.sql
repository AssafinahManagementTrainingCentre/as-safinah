create function public.confirm_sham_cash_payment(
  p_telegram_user_id bigint,
  p_reference text,
  p_amount_minor bigint,
  p_currency text,
  p_transaction_reference text
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  application public.applications%rowtype;
  payment public.payments%rowtype;
  failed_constraint text;
begin
  select id into actor from public.admin_memberships
    where telegram_user_id = p_telegram_user_id and is_active and can_confirm_payments
    for share;
  if actor is null then return 'forbidden'; end if;

  if p_reference is null or p_reference !~ '^AS-[0-9]{4,19}$'
    or p_amount_minor is null or p_amount_minor <= 0
    or p_currency is null or p_currency !~ '^[A-Z]{3}$'
    or p_transaction_reference is null
    or p_transaction_reference !~ '^[!-~]{1,120}$'
  then
    return 'invalid';
  end if;

  select * into application from public.applications
    where reference_code = p_reference for update;
  if not found then return 'not_found'; end if;

  select * into payment from public.payments
    where application_id = application.id and status = 'paid';
  if found then
    if payment.method = 'sham_cash'
      and lower(payment.transaction_reference) = lower(p_transaction_reference)
      and payment.amount_minor = p_amount_minor and payment.currency = p_currency
    then
      return 'already_confirmed';
    end if;
    return 'already_paid';
  end if;

  if application.decision_status <> 'approved' or application.expected_amount_minor is null then
    return 'not_ready';
  end if;
  if application.expected_amount_minor <> p_amount_minor or application.expected_currency <> p_currency then
    return 'quote_mismatch';
  end if;

  begin
    insert into public.payments (
      application_id, method, status, amount_minor, currency,
      transaction_reference, confirmed_by, confirmed_at
    ) values (
      application.id, 'sham_cash', 'paid', p_amount_minor, p_currency,
      p_transaction_reference, actor, now()
    ) returning id into payment.id;
  exception when unique_violation then
    get stacked diagnostics failed_constraint = CONSTRAINT_NAME;
    if failed_constraint = 'payments_sham_cash_reference_idx' then return 'duplicate_transfer'; end if;
    if failed_constraint = 'payments_one_paid_per_application_idx' then return 'already_paid'; end if;
    raise;
  end;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (actor, 'payment.confirmed', 'payment', payment.id, jsonb_build_object('reference', p_reference));
  return 'confirmed';
end;
$$;

revoke all on function public.confirm_sham_cash_payment(bigint, text, bigint, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.confirm_sham_cash_payment(bigint, text, bigint, text, text) to service_role;

-- The operator searches by the same reference already visible in Telegram and Sheets.
create unique index applications_reference_code_idx on public.applications (reference_code);

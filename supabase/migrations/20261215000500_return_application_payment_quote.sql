-- Return the amount fixed on this application instead of reading a live catalogue price.
create or replace function public.record_application_with_reference(
  p_full_name text, p_email text, p_programme_id text, p_message text, p_challenge_hash text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved_id uuid;
  result jsonb;
begin
  saved_id := public.record_application(p_full_name, p_email, p_programme_id, p_message, p_challenge_hash);
  select jsonb_build_object(
    'id', a.id,
    'reference', a.reference_code,
    'payment_quote', case when a.decision_status = 'approved' and a.expected_amount_minor is not null then
      jsonb_build_object('amountMinor', a.expected_amount_minor::text, 'currency', a.expected_currency)
    end
  ) into result
  from public.applications a
  where a.id = saved_id;
  return result;
end;
$$;

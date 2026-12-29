-- Apply after checking the email link on the deployed Apps Script.
create or replace function public.queue_application_delivery() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.application_deliveries (application_id, channel) values (new.id, 'sheets');
  if new.programme_id not in ('management-intro-am','management-intro-pm',
    'management-intro-male-am','management-intro-male-pm','management-intro-female-am','management-intro-female-pm') then
    insert into public.application_deliveries (application_id, channel) values (new.id, 'telegram');
  end if;
  return new;
end;
$$;

begin;

-- A cash booking has no payment quote but still holds a seat; past the limit it joins the waiting list.
do $$
declare
  saved jsonb;
  book constant text := 'select public.submit_verified_enrolment_with_contacts(''Seat fixture'', $1, ''management-intro-am'', '''', $2, ''self'', null, null, null, null, false, $3, null, ''en'', null, null, ''@fixture'')';
begin
  update public.course_sessions set seat_limit = 2, starts_at = now() + interval '1 day', ends_at = null
  where course_id = 'management-intro-am';
  delete from public.applications where programme_id = 'management-intro-am';
  execute book into saved using 'seat-cash@example.test', repeat('a', 64), 'cash';
  if saved->'waitlisted' is distinct from 'false'::jsonb or saved->'payment_quote' is distinct from 'null'::jsonb then
    raise exception 'A cash booking with free seats was not held: %', saved;
  end if;
  execute book into saved using 'seat-sham@example.test', repeat('b', 64), 'sham-cash';
  if saved->'waitlisted' is distinct from 'false'::jsonb or saved->'payment_quote'->>'currency' is distinct from 'USD' then
    raise exception 'A Sham Cash booking with free seats was not held: %', saved;
  end if;
  execute book into saved using 'seat-late@example.test', repeat('c', 64), 'cash';
  if saved->'waitlisted' is distinct from 'true'::jsonb then
    raise exception 'A booking past the limit was not waitlisted: %', saved;
  end if;
  if has_function_privilege('anon', 'public.submit_verified_enrolment_with_contacts(text,text,text,text,text,text,text,text,text,text,boolean,text,text,text,text,text,text)', 'execute') then
    raise exception 'The public can call the intake function directly';
  end if;
end;
$$;

rollback;

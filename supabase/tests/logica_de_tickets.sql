-- Prueba de la lógica de tickets (migración logica_de_tickets).
--
-- Se ejecuta entera dentro de un bloque que termina siempre con una excepción,
-- así que Postgres deshace todo: no deja usuarios, categorías ni tickets.
-- El resultado aparece en el mensaje de error «RESULTADO (todo revertido)».
--
-- Uso:
--   npx supabase db query --remote -f supabase/tests/logica_de_tickets.sql
--
-- Cada línea del resultado marcada con ✔ es una regla que se cumple;
-- ⚠️ indica un fallo.

do $$
declare
  admin_id uuid := gen_random_uuid();
  lucia_id uuid := gen_random_uuid();
  marc_id  uuid := gen_random_uuid();
  t_id uuid;
  r record;
  log text := '';
  n int;
begin
  -- Usuarios: el trigger de auth.users debe crear los perfiles con su rol
  insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    (admin_id, 'test-admin@x.test', '{"role":"admin"}', '{"full_name":"Admin Test"}'),
    (lucia_id, 'test-lucia@x.test', '{"role":"owner"}', '{"full_name":"Lucía Test"}'),
    (marc_id,  'test-marc@x.test',  '{}',               '{}');
  select role, full_name into r from public.profiles where id = admin_id;
  log := log || format(E'\n1 perfil admin: rol=%s nombre=%s', r.role, r.full_name);
  select role, full_name into r from public.profiles where id = marc_id;
  log := log || format(E'\n2 perfil sin metadatos: rol=%s nombre=%s (por defecto)', r.role, r.full_name);

  insert into public.categories (id, name, description, owner_id, sort_order) values
    ('test_res', 'Test Reservas', 'x', lucia_id, 1),
    ('test_fac', 'Test Facturación', 'x', marc_id, 2);

  -- Ticket nuevo (como en la importación, sin sesión = sistema)
  insert into public.tickets (source, source_email_id, from_name, from_email, subject, body)
  values ('email', 'TEST-001', 'Cliente', 'c@x.test', 'Asunto', 'Cuerpo') returning id into t_id;
  select owner_id, classification_state, status into r from public.tickets where id = t_id;
  log := log || format(E'\n3 ticket nuevo: owner=%s estado_clasif=%s status=%s', coalesce(r.owner_id::text,'null'), r.classification_state, r.status);

  -- Clasificación correcta (sistema)
  update public.tickets set classification_state = 'classified', category_id = 'test_res',
    model_category_id = 'test_res', confidence = 0.9, reason = 'motivo', classified_at = now()
  where id = t_id;
  select owner_id = lucia_id as ok into r from public.tickets where id = t_id;
  log := log || format(E'\n4 clasificado como test_res → responsable Lucía: %s', case when r.ok then '✔' else '⚠️' end);

  -- Clasificación incompleta: la constraint debe rechazarla
  begin
    insert into public.tickets (source, source_email_id, from_name, from_email, subject, body, classification_state)
    values ('email', 'TEST-002', 'a', 'a@x.test', 's', 'b', 'classified');
    log := log || E'\n5 clasificación incompleta: ACEPTADA ⚠️';
  exception when check_violation then
    log := log || E'\n5 clasificación incompleta: rechazada ✔';
  end;

  -- Email sin source_email_id
  begin
    insert into public.tickets (source, from_name, from_email, subject, body)
    values ('email', 'a', 'a@x.test', 's', 'b');
    log := log || E'\n6 email sin MAIL-id: ACEPTADO ⚠️';
  exception when check_violation then
    log := log || E'\n6 email sin MAIL-id: rechazado ✔';
  end;

  -- Duplicado de importación
  begin
    insert into public.tickets (source, source_email_id, from_name, from_email, subject, body)
    values ('email', 'TEST-001', 'a', 'a@x.test', 's', 'b');
    log := log || E'\n7 MAIL-id duplicado: ACEPTADO ⚠️';
  exception when unique_violation then
    log := log || E'\n7 MAIL-id duplicado: rechazado ✔';
  end;

  -- Sesión de Lucía (responsable): mueve el estado, OK
  perform set_config('request.jwt.claims', json_build_object('sub', lucia_id, 'role', 'authenticated')::text, true);
  update public.tickets set status = 'en_curso' where id = t_id;
  log := log || E'\n8 Lucía mueve a en_curso: ok ✔';

  -- Lucía intenta reclasificar: debe fallar
  begin
    update public.tickets set category_id = 'test_fac' where id = t_id;
    log := log || E'\n9 Lucía reclasifica: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n9 Lucía reclasifica: bloqueado ✔';
  end;

  -- Sesión del admin: corrige la categoría → cambia el responsable
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  log := log || format(E'\n10 is_admin() en sesión admin: %s', public.is_admin());
  update public.tickets set category_id = 'test_fac' where id = t_id;
  select owner_id = marc_id as ok, model_category_id into r from public.tickets where id = t_id;
  log := log || format(E'\n11 admin corrige a test_fac → responsable Marc: %s · categoría del modelo intacta: %s', r.ok, r.model_category_id);

  -- Nadie puede cambiar la categoría del modelo, ni el admin
  begin
    update public.tickets set model_category_id = 'test_fac' where id = t_id;
    log := log || E'\n12 cambiar categoría del modelo: PERMITIDO ⚠️';
  exception when check_violation then
    log := log || E'\n12 cambiar categoría del modelo: bloqueado ✔';
  end;

  -- Historial
  log := log || E'\n13 historial:';
  for r in select e.type, e.from_value, e.to_value, p.full_name as actor
           from public.ticket_events e left join public.profiles p on p.id = e.actor_id
           where e.ticket_id = t_id order by e.id loop
    log := log || format(E'\n     %s  %s → %s  (por %s)', r.type, coalesce(r.from_value,'∅'), coalesce(r.to_value,'∅'), coalesce(r.actor,'sistema'));
  end loop;


  raise exception 'RESULTADO (todo revertido):%', log;
end $$;

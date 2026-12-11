-- Prueba de la seguridad (migración seguridad_y_permisos): GRANT + RLS.
--
-- Crea un administrador, dos responsables y tres tickets, y después actúa como
-- cada uno de ellos con su rol real de Postgres (anon / authenticated) y sus
-- claims JWT, igual que una petición de la API de Supabase.
--
-- Todo se deshace al final (el bloque termina con una excepción).
--
-- Uso:
--   npx supabase db query --remote -f supabase/tests/seguridad_y_permisos.sql
--
-- ✔ = la regla se cumple · ⚠️ = fallo

do $$
declare
  admin_id uuid := gen_random_uuid();
  lucia_id uuid := gen_random_uuid();
  marc_id  uuid := gen_random_uuid();
  t_lucia uuid;
  t_marc  uuid;
  t_fail  uuid;
  n int;
  log text := '';
begin
  -- Datos de prueba (como postgres)
  insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
    (admin_id, 'test-admin@x.test', '{"role":"admin"}', '{"full_name":"Admin"}'),
    (lucia_id, 'test-lucia@x.test', '{"role":"owner"}', '{"full_name":"Lucía"}'),
    (marc_id,  'test-marc@x.test',  '{"role":"owner"}', '{"full_name":"Marc"}');

  insert into public.categories (id, name, description, owner_id) values
    ('test_res', 'Test Reservas', 'x', lucia_id),
    ('test_fac', 'Test Facturación', 'x', marc_id);

  insert into public.tickets (source, source_email_id, from_name, from_email, subject, body,
                              classification_state, category_id, model_category_id, confidence, reason)
  values ('email', 'TEST-L', 'a', 'a@x.test', 'de Lucía', 'b', 'classified', 'test_res', 'test_res', 0.9, 'r')
  returning id into t_lucia;
  insert into public.tickets (source, source_email_id, from_name, from_email, subject, body,
                              classification_state, category_id, model_category_id, confidence, reason)
  values ('email', 'TEST-M', 'a', 'a@x.test', 'de Marc', 'b', 'classified', 'test_fac', 'test_fac', 0.9, 'r')
  returning id into t_marc;
  insert into public.tickets (source, source_email_id, from_name, from_email, subject, body, classification_state)
  values ('email', 'TEST-F', 'a', 'a@x.test', 'sin clasificar', 'b', 'failed')
  returning id into t_fail;

  -- -------------------------------------------------------------------------
  -- Visitante sin sesión
  -- -------------------------------------------------------------------------
  execute 'set local role anon';
  begin
    perform 1 from public.tickets;
    log := log || E'\n1 anon lee tickets: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n1 anon lee tickets: denegado ✔';
  end;
  begin
    perform 1 from public.profiles;
    log := log || E'\n2 anon lee perfiles: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n2 anon lee perfiles: denegado ✔';
  end;
  execute 'reset role';

  -- -------------------------------------------------------------------------
  -- Lucía, responsable de reservas
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', lucia_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into n from public.tickets;
  log := log || format(E'\n3 Lucía ve %s ticket(s) (espera 1) %s', n, case when n = 1 then '✔' else '⚠️' end);

  select count(*) into n from public.tickets where id = t_marc;
  log := log || format(E'\n4 Lucía ve el ticket de Marc: %s', case when n = 0 then 'no ✔' else 'SÍ ⚠️' end);

  update public.tickets set status = 'resuelto' where id = t_marc;
  get diagnostics n = row_count;
  log := log || format(E'\n5 Lucía mueve el ticket de Marc: %s', case when n = 0 then '0 filas afectadas ✔' else 'MOVIDO ⚠️' end);

  update public.tickets set status = 'en_curso' where id = t_lucia;
  get diagnostics n = row_count;
  log := log || format(E'\n6 Lucía mueve su ticket: %s', case when n = 1 then 'ok ✔' else 'NO ⚠️' end);

  begin
    update public.tickets set confidence = 0.1 where id = t_lucia;
    log := log || E'\n7 Lucía cambia la confianza: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n7 Lucía cambia la confianza: denegado (permiso de columna) ✔';
  end;

  begin
    update public.tickets set category_id = 'test_fac' where id = t_lucia;
    log := log || E'\n8 Lucía reclasifica su ticket: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n8 Lucía reclasifica su ticket: denegado ✔';
  end;

  begin
    insert into public.tickets (source, from_name, from_email, subject, body)
    values ('manual', 'a', 'a@x.test', 's', 'b');
    log := log || E'\n9 Lucía crea un ticket: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n9 Lucía crea un ticket: denegado ✔';
  end;

  begin
    delete from public.tickets where id = t_lucia;
    log := log || E'\n10 Lucía borra su ticket: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n10 Lucía borra su ticket: denegado ✔';
  end;

  begin
    insert into public.ticket_events (ticket_id, type) values (t_lucia, 'status_changed');
    log := log || E'\n11 Lucía escribe en el historial: PERMITIDO ⚠️';
  exception when insufficient_privilege then
    log := log || E'\n11 Lucía escribe en el historial: denegado ✔';
  end;

  select count(*) into n from public.ticket_events where ticket_id = t_marc;
  log := log || format(E'\n12 Lucía ve el historial de Marc: %s', case when n = 0 then 'no ✔' else 'SÍ ⚠️' end);

  select count(*) into n from public.ticket_events where ticket_id = t_lucia;
  log := log || format(E'\n13 Lucía ve el historial de su ticket: %s evento(s) %s', n, case when n > 0 then '✔' else '⚠️' end);

  update public.categories set owner_id = lucia_id where id = 'test_fac';
  get diagnostics n = row_count;
  log := log || format(E'\n14 Lucía cambia el responsable de una categoría: %s', case when n = 0 then '0 filas afectadas ✔' else 'CAMBIADO ⚠️' end);

  select count(*) into n from public.tickets where classification_state = 'failed';
  log := log || format(E'\n15 Lucía ve los «Sin clasificar»: %s', case when n = 0 then 'no ✔' else 'SÍ ⚠️' end);

  execute 'reset role';

  -- -------------------------------------------------------------------------
  -- Administrador
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into n from public.tickets;
  log := log || format(E'\n16 Admin ve %s tickets (espera 3, incluido el sin clasificar) %s', n, case when n = 3 then '✔' else '⚠️' end);

  update public.tickets set category_id = 'test_fac' where id = t_lucia;
  get diagnostics n = row_count;
  log := log || format(E'\n17 Admin reclasifica el ticket de Lucía: %s', case when n = 1 then 'ok ✔' else 'NO ⚠️' end);

  select count(*) into n from public.ticket_events;
  log := log || format(E'\n18 Admin ve todo el historial: %s evento(s) %s', n, case when n >= 5 then '✔' else '⚠️' end);

  update public.categories set owner_id = marc_id where id = 'test_res';
  get diagnostics n = row_count;
  log := log || format(E'\n19 Admin cambia el responsable de una categoría: %s', case when n = 1 then 'ok ✔' else 'NO ⚠️' end);

  execute 'reset role';

  -- -------------------------------------------------------------------------
  -- Lucía otra vez: el ticket que el admin reasignó a Marc ya no es suyo
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', lucia_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into n from public.tickets where id = t_lucia;
  log := log || format(E'\n20 Tras la reasignación, Lucía ya no ve ese ticket: %s', case when n = 0 then '✔' else '⚠️' end);

  execute 'reset role';

  raise exception 'RESULTADO (todo revertido):%', log;
end $$;

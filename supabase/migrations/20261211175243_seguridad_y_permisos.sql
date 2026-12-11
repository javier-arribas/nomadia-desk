-- Seguridad en dos capas:
--   1. GRANT: qué operaciones y qué columnas puede tocar cada rol.
--   2. RLS: sobre qué filas.
--
-- Roles de Supabase:
--   anon           visitante sin sesión → no accede a nada.
--   authenticated  usuario con sesión (administrador o responsable).
--   service_role   el servidor (importación, clasificación, seed). Ignora RLS.
--                  Su clave nunca sale del servidor.

-- ---------------------------------------------------------------------------
-- 1. Permisos por rol
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.categories, public.tickets, public.ticket_events
  from anon, authenticated;

grant all on public.profiles, public.categories, public.tickets, public.ticket_events
  to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Lectura para cualquier usuario con sesión; RLS decide qué filas.
grant select on public.profiles, public.categories, public.tickets, public.ticket_events
  to authenticated;

-- Escritura limitada a columnas concretas:
--   · status: el responsable mueve sus tickets en el kanban.
--   · category_id: el administrador corrige la clasificación
--     (el trigger guard_ticket_update impide que lo haga un responsable).
-- El resto de columnas (correo original, confianza, motivo, categoría del modelo…)
-- solo las escribe el servidor.
grant update (status, category_id) on public.tickets to authenticated;

-- El administrador puede cambiar el responsable de una categoría.
grant update (owner_id) on public.categories to authenticated;

-- Sin insert ni delete para usuarios: los tickets se crean en el servidor,
-- que es quien llama al clasificador, y no se borran.

-- ---------------------------------------------------------------------------
-- 2. Políticas RLS
-- auth.uid() e is_admin() van dentro de un select para que Postgres los
-- evalúe una vez por consulta y no una vez por fila.
-- ---------------------------------------------------------------------------

-- Perfiles: los usuarios con sesión ven a todo el equipo (nombres en tableros y filtros).
create policy "Usuarios con sesión ven los perfiles"
  on public.profiles for select
  to authenticated
  using (true);

-- Categorías: lectura para todos; solo el administrador las modifica.
create policy "Usuarios con sesión ven las categorías"
  on public.categories for select
  to authenticated
  using (true);

create policy "El administrador modifica las categorías"
  on public.categories for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Tickets: el administrador ve y modifica todos; cada responsable, solo los suyos.
create policy "Administrador o responsable ven el ticket"
  on public.tickets for select
  to authenticated
  using (
    (select public.is_admin())
    or owner_id = (select auth.uid())
  );

-- with check impide además que un responsable «se quite» un ticket de encima
-- dejándolo en manos de otro.
create policy "Administrador o responsable modifican el ticket"
  on public.tickets for update
  to authenticated
  using (
    (select public.is_admin())
    or owner_id = (select auth.uid())
  )
  with check (
    (select public.is_admin())
    or owner_id = (select auth.uid())
  );

-- Historial: visible si el ticket es visible. La subconsulta sobre tickets
-- ya pasa por su política, así que la regla no se repite.
create policy "Historial visible si el ticket es visible"
  on public.ticket_events for select
  to authenticated
  using (
    exists (select 1 from public.tickets t where t.id = ticket_events.ticket_id)
  );

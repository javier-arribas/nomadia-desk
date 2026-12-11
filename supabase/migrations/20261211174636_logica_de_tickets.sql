-- Lógica de negocio que vive en la base de datos:
--   1. Alta automática del perfil al crear un usuario en Auth.
--   2. is_admin(), que usan los triggers y las políticas RLS.
--   3. Asignación del responsable a partir de la categoría.
--   4. Reglas de edición de tickets (qué puede cambiar quién).
--   5. Historial de cambios en ticket_events.
--   6. updated_at automático.
--
-- Las funciones security definer fijan search_path = '' y cualifican todos los
-- nombres con su esquema, para que nadie pueda suplantar tablas o funciones.

-- ---------------------------------------------------------------------------
-- 1. Perfil al crear un usuario
-- El rol se lee de raw_app_meta_data, que solo puede escribir el servidor.
-- raw_user_meta_data lo puede modificar el propio usuario, así que no sirve
-- para decidir permisos.
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.email,
    coalesce((new.raw_app_meta_data ->> 'role')::public.user_role, 'owner')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. ¿El usuario de la sesión es administrador?
-- security definer para poder leer profiles sin depender de sus políticas RLS
-- (si no, las políticas de profiles que lo usen entrarían en recursión).
-- ---------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Responsable según la categoría
-- Cada vez que cambia la categoría (clasificación o corrección del admin),
-- el responsable se toma de categories. Así la regla no depende del código.
-- ---------------------------------------------------------------------------

create function public.assign_ticket_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category_id is null then
    new.owner_id := null;
  else
    select c.owner_id into new.owner_id
    from public.categories c
    where c.id = new.category_id;
  end if;
  return new;
end;
$$;

create trigger tickets_assign_owner
  before insert or update of category_id on public.tickets
  for each row execute function public.assign_ticket_owner();

-- ---------------------------------------------------------------------------
-- 4. Reglas de edición
--   · La categoría propuesta por el modelo no cambia una vez fijada:
--     es la referencia para medir aciertos.
--   · Un responsable solo puede cambiar el estado de sus tickets.
--   · Solo el administrador corrige la categoría.
-- auth.uid() es null cuando actúa el servidor con la service role
-- (importación y clasificación), que no tiene estas restricciones.
-- ---------------------------------------------------------------------------

create function public.guard_ticket_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.model_category_id is not null
     and new.model_category_id is distinct from old.model_category_id then
    raise exception 'La categoría propuesta por el modelo no se puede modificar'
      using errcode = 'check_violation';
  end if;

  if (select auth.uid()) is not null and not public.is_admin() then
    if new.category_id is distinct from old.category_id then
      raise exception 'Solo el administrador puede cambiar la categoría de un ticket'
        using errcode = 'insufficient_privilege';
    end if;
  end if;

  return new;
end;
$$;

create trigger tickets_guard_update
  before update on public.tickets
  for each row execute function public.guard_ticket_update();

-- ---------------------------------------------------------------------------
-- 5. Historial
-- Se escribe desde un trigger: no hay forma de cambiar un ticket sin dejar
-- rastro, y el cliente no necesita permisos de escritura sobre ticket_events.
-- ---------------------------------------------------------------------------

create function public.log_ticket_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into public.ticket_events (ticket_id, actor_id, type, to_value)
    values (new.id, coalesce(actor, new.created_by), 'created', new.source::text);
    return new;
  end if;

  -- Resultado de una clasificación (la primera o un reintento)
  if new.classification_state is distinct from old.classification_state then
    if new.classification_state = 'classified' then
      insert into public.ticket_events (ticket_id, actor_id, type, from_value, to_value)
      values (new.id, actor, 'classified', old.category_id, new.category_id);
    elsif new.classification_state = 'failed' then
      insert into public.ticket_events (ticket_id, actor_id, type, to_value)
      values (new.id, actor, 'classification_failed', new.classification_error);
    end if;
  -- Corrección manual de la categoría
  elsif new.category_id is distinct from old.category_id then
    insert into public.ticket_events (ticket_id, actor_id, type, from_value, to_value)
    values (new.id, actor, 'category_changed', old.category_id, new.category_id);
  end if;

  if new.status is distinct from old.status then
    insert into public.ticket_events (ticket_id, actor_id, type, from_value, to_value)
    values (new.id, actor, 'status_changed', old.status::text, new.status::text);
  end if;

  return new;
end;
$$;

create trigger tickets_log_event
  after insert or update on public.tickets
  for each row execute function public.log_ticket_event();

-- ---------------------------------------------------------------------------
-- 6. updated_at
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_set_updated_at
  before update on public.tickets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Las funciones de trigger no deben poder llamarse por RPC.
-- is_admin() sí la necesitan los usuarios autenticados (políticas RLS).
-- ---------------------------------------------------------------------------

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.assign_ticket_owner() from public, anon, authenticated;
revoke execute on function public.guard_ticket_update() from public, anon, authenticated;
revoke execute on function public.log_ticket_event() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

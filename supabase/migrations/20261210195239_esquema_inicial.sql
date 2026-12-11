-- Esquema inicial de la mesa de soporte.
-- Tablas: profiles, categories, tickets y ticket_events.
-- La lógica (asignación de responsable, historial) y las políticas RLS van en migraciones aparte.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type public.user_role as enum ('admin', 'owner');

create type public.ticket_status as enum ('nuevo', 'en_curso', 'esperando_cliente', 'resuelto');

create type public.ticket_source as enum ('email', 'manual');

-- Estado de la clasificación, independiente del estado de trabajo del ticket.
-- 'failed' es lo que la interfaz muestra como «Sin clasificar».
create type public.classification_state as enum ('pending', 'classified', 'failed');

create type public.ticket_event_type as enum (
  'created',
  'classified',
  'classification_failed',
  'status_changed',
  'category_changed'
);

-- ---------------------------------------------------------------------------
-- Perfiles: un registro por usuario de Supabase Auth
-- ---------------------------------------------------------------------------

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  email      text not null unique,
  role       public.user_role not null default 'owner',
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Usuarios de la aplicación con su rol (administrador o responsable).';

-- ---------------------------------------------------------------------------
-- Categorías y su responsable
-- La relación categoría → responsable vive aquí, no en el código.
-- ---------------------------------------------------------------------------

create table public.categories (
  id          text primary key check (id ~ '^[a-z_]+$'),
  name        text not null unique,
  description text not null,
  owner_id    uuid references public.profiles (id) on delete set null,
  sort_order  smallint not null default 0
);

comment on table public.categories is 'Las cuatro categorías de soporte y el responsable que recibe sus tickets.';
comment on column public.categories.description is 'Qué cubre la categoría. También se usa para construir el prompt del clasificador.';

-- ---------------------------------------------------------------------------
-- Tickets
-- ---------------------------------------------------------------------------

create table public.tickets (
  id                   uuid primary key default gen_random_uuid(),
  -- Referencia corta y legible para la interfaz (#1, #2…)
  number               integer generated always as identity unique,

  -- Origen y correo original, que se conserva completo
  source               public.ticket_source not null,
  source_email_id      text unique,
  from_name            text not null,
  from_email           text not null,
  subject              text not null,
  body                 text not null,
  received_at          timestamptz not null default now(),

  -- Trabajo
  status               public.ticket_status not null default 'nuevo',
  category_id          text references public.categories (id),
  owner_id             uuid references public.profiles (id) on delete set null,

  -- Resultado de la clasificación
  classification_state public.classification_state not null default 'pending',
  model_category_id    text references public.categories (id),
  confidence           numeric(3, 2) check (confidence between 0 and 1),
  reason               text,
  classification_error text,
  model_name           text,
  prompt_version       text,
  classified_at        timestamptz,

  created_by           uuid references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  -- Los correos del pool llevan su id (MAIL-001…) y es lo que hace la importación idempotente.
  -- Las altas manuales no tienen.
  constraint tickets_source_email_id_matches_source check (
    (source = 'email' and source_email_id is not null)
    or (source = 'manual' and source_email_id is null)
  ),

  -- Un ticket clasificado siempre tiene categoría, propuesta del modelo, confianza y motivo.
  constraint tickets_classified_is_complete check (
    classification_state <> 'classified'
    or (
      category_id is not null
      and model_category_id is not null
      and confidence is not null
      and reason is not null
    )
  )
);

comment on table public.tickets is 'Tickets de soporte: correo original, clasificación del modelo, categoría vigente, responsable y estado.';
comment on column public.tickets.category_id is 'Categoría vigente. La propone el modelo y el administrador puede corregirla.';
comment on column public.tickets.model_category_id is 'Categoría que propuso el modelo. No cambia aunque el administrador corrija, para poder medir aciertos.';
comment on column public.tickets.owner_id is 'Responsable. Se deriva de la categoría mediante un trigger.';

create index tickets_owner_status_idx on public.tickets (owner_id, status);
create index tickets_category_idx on public.tickets (category_id);
create index tickets_classification_state_idx on public.tickets (classification_state);
create index tickets_received_at_idx on public.tickets (received_at desc);

-- ---------------------------------------------------------------------------
-- Historial de cambios de cada ticket
-- ---------------------------------------------------------------------------

create table public.ticket_events (
  id         bigint generated always as identity primary key,
  ticket_id  uuid not null references public.tickets (id) on delete cascade,
  -- null cuando el cambio lo hace el sistema (importación, clasificación)
  actor_id   uuid references public.profiles (id) on delete set null,
  type       public.ticket_event_type not null,
  from_value text,
  to_value   text,
  created_at timestamptz not null default now()
);

comment on table public.ticket_events is 'Historial de cambios de estado y de categoría: quién y cuándo.';

create index ticket_events_ticket_idx on public.ticket_events (ticket_id, created_at);

-- ---------------------------------------------------------------------------
-- RLS activado desde el principio: sin políticas, nadie lee ni escribe
-- a través de la API. Las políticas se definen en una migración posterior.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_events enable row level security;

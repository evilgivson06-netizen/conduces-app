-- =========================================================================
-- 0001_extensions_and_tables.sql
-- Sistema de Control de Conduces — esquema base
-- =========================================================================

-- Necesaria para búsquedas rápidas por similitud (ILIKE '%texto%') con índices GIN.
create extension if not exists pg_trgm;
-- gen_random_uuid()
create extension if not exists pgcrypto;

-- -------------------------------------------------------------------------
-- profiles: un registro por usuario de auth.users, con su rol de aplicación.
-- -------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'digitador' check (role in ('admin', 'digitador', 'consulta')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Perfil de aplicación (rol) para cada usuario autenticado.';

-- Crea automáticamente un profile cuando se registra un usuario en auth.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    coalesce(new.raw_user_meta_data ->> 'role', 'digitador')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -------------------------------------------------------------------------
-- schools: centros escolares
-- -------------------------------------------------------------------------
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  director text,
  phone text,
  address text,
  province text,
  municipality text,
  regional_district text,
  default_rations integer check (default_rations is null or default_rations > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles (id),
  constraint schools_code_unique unique (code)
);

comment on column public.schools.code is 'Código del centro. SIEMPRE texto: puede iniciar con cero (ej. 04600).';

create index if not exists schools_code_trgm_idx on public.schools using gin (code gin_trgm_ops);
create index if not exists schools_name_trgm_idx on public.schools using gin (name gin_trgm_ops);
create index if not exists schools_director_trgm_idx on public.schools using gin (director gin_trgm_ops);
create index if not exists schools_active_idx on public.schools (active);

-- -------------------------------------------------------------------------
-- menus: menús reutilizables para la descripción del producto
-- -------------------------------------------------------------------------
create table if not exists public.menus (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------------------------
-- delivery_notes: conduces
-- -------------------------------------------------------------------------
create table if not exists public.delivery_notes (
  id uuid primary key default gen_random_uuid(),
  delivery_number text not null,
  date date not null,
  school_id uuid not null references public.schools (id),
  ration_quantity integer not null check (ration_quantity > 0),
  service_type text not null default 'Raciones de Almuerzo Escolar con Postre',
  menu_id uuid references public.menus (id),
  product_description text,
  observations text,
  status text not null default 'active' check (status in ('active', 'cancelled')),

  -- Snapshots: copia de los datos del centro al momento de crear el conduce.
  -- Un conduce histórico NUNCA cambia aunque después se edite la ficha del centro.
  school_code_snapshot text not null,
  school_name_snapshot text not null,
  director_snapshot text,
  phone_snapshot text,
  address_snapshot text,
  municipality_snapshot text,
  regional_district_snapshot text,

  created_by uuid references public.profiles (id),
  updated_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id),
  cancel_reason text
);

comment on column public.delivery_notes.delivery_number is 'Número de conduce como texto para conservar ceros iniciales (ej. 001).';

-- Evita el mismo número de conduce repetido en la misma fecha, solo entre
-- conduces activos (uno anulado libera el número para poder corregirlo).
create unique index if not exists delivery_notes_date_number_active_unique
  on public.delivery_notes (date, delivery_number)
  where (status = 'active');

create index if not exists delivery_notes_date_idx on public.delivery_notes (date);
create index if not exists delivery_notes_school_id_idx on public.delivery_notes (school_id);
create index if not exists delivery_notes_status_idx on public.delivery_notes (status);
create index if not exists delivery_notes_number_trgm_idx on public.delivery_notes using gin (delivery_number gin_trgm_ops);
create index if not exists delivery_notes_code_snapshot_trgm_idx on public.delivery_notes using gin (school_code_snapshot gin_trgm_ops);
create index if not exists delivery_notes_name_snapshot_trgm_idx on public.delivery_notes using gin (school_name_snapshot gin_trgm_ops);

-- -------------------------------------------------------------------------
-- company_settings: datos de la empresa (fila única, id = 1)
-- -------------------------------------------------------------------------
create table if not exists public.company_settings (
  id smallint primary key default 1,
  company_name text not null default 'DAMLAU SRL.',
  rnc text,
  phone text,
  email text,
  address text,
  logo_url text,
  date_format text not null default 'DD/MM/YYYY',
  updated_at timestamptz not null default now(),
  constraint company_settings_single_row check (id = 1)
);

-- -------------------------------------------------------------------------
-- audit_logs: bitácora de auditoría
-- -------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);

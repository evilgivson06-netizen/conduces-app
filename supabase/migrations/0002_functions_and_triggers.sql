-- =========================================================================
-- 0002_functions_and_triggers.sql
-- Numeración segura, snapshots históricos, guardado por lote y utilidades.
-- =========================================================================

-- -------------------------------------------------------------------------
-- Helper: rol de aplicación del usuario autenticado actual.
-- SECURITY DEFINER a propósito: evita recursión infinita cuando las
-- políticas RLS de la tabla `profiles` necesitan conocer el propio rol.
-- -------------------------------------------------------------------------
create or replace function public.current_role_name()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- -------------------------------------------------------------------------
-- updated_at automático
-- -------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists schools_set_updated_at on public.schools;
create trigger schools_set_updated_at
  before update on public.schools
  for each row execute function public.set_updated_at();

drop trigger if exists delivery_notes_set_updated_at on public.delivery_notes;
create trigger delivery_notes_set_updated_at
  before update on public.delivery_notes
  for each row execute function public.set_updated_at();

drop trigger if exists company_settings_set_updated_at on public.company_settings;
create trigger company_settings_set_updated_at
  before update on public.company_settings
  for each row execute function public.set_updated_at();

-- -------------------------------------------------------------------------
-- Numeración segura de conduces (evita condiciones de carrera entre
-- varios usuarios registrando al mismo tiempo). MAX(numero)+1 desde el
-- frontend NO es seguro; nextval() sobre una secuencia sí lo es.
-- -------------------------------------------------------------------------
create sequence if not exists public.delivery_note_seq start 1 increment 1;

grant usage, select on sequence public.delivery_note_seq to authenticated;

create or replace function public.next_delivery_number()
returns text
language sql
security invoker
as $$
  select lpad(nextval('public.delivery_note_seq')::text, 3, '0');
$$;

comment on function public.next_delivery_number() is
  'Devuelve el próximo número de conduce de forma atómica y segura para concurrencia.';

-- Vista previa (sin consumir) del próximo número, para mostrarlo en Configuración.
create or replace function public.next_delivery_number_preview()
returns text
language sql
security invoker
stable
as $$
  select lpad(
    (case when is_called then last_value + 1 else last_value end)::text,
    3, '0'
  )
  from public.delivery_note_seq;
$$;

-- Permite a un administrador fijar el próximo número (pantalla Configuración).
create or replace function public.admin_set_next_delivery_number(new_start integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_role_name() is distinct from 'admin' then
    raise exception 'Solo un administrador puede modificar la numeración de conduces'
      using errcode = '42501';
  end if;

  if new_start < 1 then
    raise exception 'El próximo número debe ser mayor o igual a 1';
  end if;

  perform setval('public.delivery_note_seq', new_start - 1, false);
end;
$$;

-- -------------------------------------------------------------------------
-- Snapshot histórico: al crear (o reasignar el centro de) un conduce,
-- se copian los datos del centro en ese momento. Así, si luego se edita
-- la ficha del centro, los conduces históricos no cambian.
-- -------------------------------------------------------------------------
create or replace function public.set_delivery_note_snapshot()
returns trigger
language plpgsql
as $$
declare
  s public.schools%rowtype;
begin
  if (tg_op = 'INSERT') or (new.school_id is distinct from old.school_id) then
    select * into s from public.schools where id = new.school_id;

    if not found then
      raise exception 'El centro escolar seleccionado no existe' using errcode = '23503';
    end if;

    new.school_code_snapshot := s.code;
    new.school_name_snapshot := s.name;
    new.director_snapshot := s.director;
    new.phone_snapshot := s.phone;
    new.address_snapshot := s.address;
    new.municipality_snapshot := s.municipality;
    new.regional_district_snapshot := s.regional_district;
  end if;

  return new;
end;
$$;

drop trigger if exists delivery_notes_set_snapshot on public.delivery_notes;
create trigger delivery_notes_set_snapshot
  before insert or update of school_id on public.delivery_notes
  for each row execute function public.set_delivery_note_snapshot();

-- -------------------------------------------------------------------------
-- Guardado por lote (Registro Rápido). Se ejecuta dentro de la transacción
-- implícita de la función: si UNA fila falla (centro inexistente, cantidad
-- inválida, número de conduce duplicado, etc.) TODA la operación se revierte
-- y no queda nada guardado a medias. SECURITY INVOKER: respeta RLS igual
-- que un insert normal, así que solo admin/digitador pueden usarla.
-- -------------------------------------------------------------------------
create or replace function public.create_delivery_notes_batch(payload jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  item jsonb;
  new_id uuid;
  inserted_ids uuid[] := array[]::uuid[];
  row_index integer := 0;
begin
  if jsonb_typeof(payload) is distinct from 'array' then
    raise exception 'El formato de datos enviado no es válido (se esperaba un arreglo)';
  end if;

  if jsonb_array_length(payload) = 0 then
    raise exception 'No hay filas para guardar';
  end if;

  for item in select * from jsonb_array_elements(payload)
  loop
    row_index := row_index + 1;

    insert into public.delivery_notes (
      delivery_number,
      date,
      school_id,
      ration_quantity,
      service_type,
      menu_id,
      product_description,
      observations,
      created_by,
      updated_by
    )
    values (
      trim(item ->> 'delivery_number'),
      (item ->> 'date')::date,
      (item ->> 'school_id')::uuid,
      (item ->> 'ration_quantity')::integer,
      coalesce(item ->> 'service_type', 'Raciones de Almuerzo Escolar con Postre'),
      nullif(item ->> 'menu_id', '')::uuid,
      item ->> 'product_description',
      item ->> 'observations',
      auth.uid(),
      auth.uid()
    )
    returning id into new_id;

    inserted_ids := array_append(inserted_ids, new_id);
  end loop;

  return jsonb_build_object(
    'inserted_count', array_length(inserted_ids, 1),
    'ids', to_jsonb(inserted_ids)
  );
exception
  when unique_violation then
    raise exception 'La fila % tiene un número de conduce duplicado para esa fecha (%).', row_index, item ->> 'delivery_number'
      using errcode = '23505';
  when foreign_key_violation then
    raise exception 'La fila % hace referencia a un centro escolar inexistente.', row_index
      using errcode = '23503';
  when check_violation then
    raise exception 'La fila % tiene una cantidad de raciones inválida (debe ser un entero mayor que cero).', row_index
      using errcode = '23514';
end;
$$;

comment on function public.create_delivery_notes_batch(jsonb) is
  'Inserta varios conduces (Registro Rápido) en una sola transacción atómica: todo o nada.';

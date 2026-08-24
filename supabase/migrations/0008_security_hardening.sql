-- =========================================================================
-- 0008_security_hardening.sql
-- V2 — Fase 2/3/28/37: correcciones de seguridad encontradas en la
-- auditoría previa a este cambio. No se destruye ningún dato.
-- =========================================================================

-- -------------------------------------------------------------------------
-- BUG REAL encontrado: la política de UPDATE de delivery_notes permitía que
-- un `digitador` reactivara un conduce anulado. El WITH CHECK original solo
-- validaba el estado FINAL de la fila (status = 'active'), sin exigir que
-- el estado ANTERIOR también fuera 'active'. Es decir: un digitador podía
-- tomar un conduce cancelado y, con una petición manipulada directamente
-- contra Supabase (saltándose el botón oculto en la UI), moverlo de
-- 'cancelled' a 'active' sin que RLS lo impidiera.
--
-- Corrección: el USING (qué filas puede tocar un digitador) ahora también
-- exige que la fila, TAL COMO ESTÁ HOY (status previo), ya sea 'active'.
-- Combinado con el WITH CHECK (que exige que el resultado también sea
-- 'active'), un digitador queda completamente incapaz de tocar cualquier
-- conduce que ya esté anulado, en cualquier dirección.
-- -------------------------------------------------------------------------
drop policy if exists delivery_notes_update on public.delivery_notes;
create policy delivery_notes_update on public.delivery_notes
  for update
  using (
    public.current_role_name() = 'admin'
    or (public.current_role_name() = 'digitador' and status = 'active')
  )
  with check (
    public.current_role_name() = 'admin'
    or (public.current_role_name() = 'digitador' and status = 'active')
  );

-- -------------------------------------------------------------------------
-- Fase 3: la numeración automática (reservar o solo previsualizar el
-- próximo número) no debe estar disponible para el rol `consulta`. Antes,
-- next_delivery_number()/_preview() eran funciones SQL simples sin chequeo
-- de rol, y el USAGE de la secuencia se concedió a todo `authenticated`:
-- cualquier usuario con sesión (incluido consulta) podía avanzar la
-- secuencia real llamando al RPC directamente, aunque la interfaz nunca
-- mostrara ese botón. Se reescriben como PL/pgSQL con verificación de rol.
-- -------------------------------------------------------------------------
create or replace function public.next_delivery_number()
returns text
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.current_role_name() not in ('admin', 'digitador') then
    raise exception 'No tiene permiso para solicitar un número de conduce.' using errcode = '42501';
  end if;

  return lpad(nextval('public.delivery_note_seq')::text, 3, '0');
end;
$$;

comment on function public.next_delivery_number() is
  'Devuelve el próximo número de conduce de forma atómica y segura para concurrencia. Solo admin/digitador.';

create or replace function public.next_delivery_number_preview()
returns text
language plpgsql
security invoker
stable
set search_path = public
as $$
declare
  v_value text;
begin
  if public.current_role_name() not in ('admin', 'digitador') then
    raise exception 'No tiene permiso para consultar la numeración de conduces.' using errcode = '42501';
  end if;

  select lpad((case when is_called then last_value + 1 else last_value end)::text, 3, '0')
  into v_value
  from public.delivery_note_seq;

  return v_value;
end;
$$;

-- -------------------------------------------------------------------------
-- Fase 28: el Registro Rápido debe rechazar TODA la operación con un
-- mensaje claro si alguna fila cae en un período cerrado — no intentar
-- insertar y fallar a medias. Se agrega una validación previa (antes del
-- loop de inserción) además de mantener el trigger de 0007 como respaldo.
-- También se traducen mejor los errores de RLS/permiso en vez de dejar
-- pasar el mensaje crudo de Postgres (Fase 37).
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
  v_item_date date;
  v_closed boolean;
begin
  if jsonb_typeof(payload) is distinct from 'array' then
    raise exception 'El formato de datos enviado no es válido (se esperaba un arreglo)';
  end if;

  if jsonb_array_length(payload) = 0 then
    raise exception 'No hay filas para guardar';
  end if;

  -- Validación previa de períodos cerrados: si CUALQUIER fila cae en un
  -- período cerrado, se rechaza TODO el lote antes de insertar nada.
  for item in select * from jsonb_array_elements(payload)
  loop
    row_index := row_index + 1;
    v_item_date := (item ->> 'date')::date;

    select exists (
      select 1 from public.monthly_closings mc
      where mc.year = extract(year from v_item_date)::int
        and mc.month = extract(month from v_item_date)::int
        and mc.status = 'closed'
    ) into v_closed;

    if v_closed then
      raise exception 'PERIOD_CLOSED|%|%|La fila % (fecha %) pertenece a un período cerrado. No se guardó ningún conduce del lote. Reabra el período antes de continuar.',
        extract(year from v_item_date)::int, extract(month from v_item_date)::int, row_index, v_item_date
        using errcode = 'PDCLS';
    end if;
  end loop;

  row_index := 0;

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
  when sqlstate 'PDCLS' then
    raise;
  when unique_violation then
    raise exception 'La fila % tiene un número de conduce duplicado para esa fecha (%). Los números anulados tampoco se reutilizan.', row_index, item ->> 'delivery_number'
      using errcode = '23505';
  when foreign_key_violation then
    raise exception 'La fila % hace referencia a un centro escolar inexistente.', row_index
      using errcode = '23503';
  when check_violation then
    raise exception 'La fila % tiene una cantidad de raciones inválida (debe ser un entero mayor que cero).', row_index
      using errcode = '23514';
  when insufficient_privilege then
    raise exception 'No tiene permiso para registrar conduces.' using errcode = '42501';
  when others then
    raise exception 'No fue posible guardar el lote (fila %): %', row_index, sqlerrm using errcode = 'P0001';
end;
$$;

comment on function public.create_delivery_notes_batch(jsonb) is
  'Inserta varios conduces (Registro Rápido) en una sola transacción atómica: todo o nada. Valida períodos cerrados antes de insertar.';

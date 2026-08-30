-- =========================================================================
-- 0011_remove_invalid_delivery_notes_25_32.sql
-- typefix12: elimina exclusivamente los conduces de prueba 25-32 y deja el
-- próximo número en 25. Los conduces 1-24 y cualquier otro registro quedan
-- fuera del alcance de esta migración.
-- =========================================================================

do $$
declare
  v_target_ids uuid[] := array[
    'dfa714bb-f656-4be0-97b8-412b948d1e1d'::uuid,
    'fd1cc6eb-ee81-4e40-bd2b-326b218e2de6'::uuid,
    '63e30b51-3f5e-40a8-8d3d-ff8617b5d8b3'::uuid,
    '21162df6-655d-4a7e-824f-5da71be08fb8'::uuid,
    '3ccdc326-fb4d-46d4-9ab4-93795258a046'::uuid,
    'a01a29cd-d410-4f71-bd21-c9c7a0651b11'::uuid,
    '7641e1b5-f874-43ab-a188-f9d9552901ee'::uuid,
    '7e0160a1-6e63-4507-b20d-82b6f6400c61'::uuid
  ];
  v_existing_targets integer;
  v_invalid_targets integer;
  v_other_25_plus integer;
  v_closed_period_targets integer;
begin
  -- Bloquea los candidatos durante toda la validación y el borrado.
  perform 1
  from public.delivery_notes
  where id = any(v_target_ids)
  for update;

  select count(*)
  into v_existing_targets
  from public.delivery_notes
  where id = any(v_target_ids);

  -- Permite volver a ejecutar la migración si el borrado ya quedó aplicado.
  if v_existing_targets = 0 then
    if exists (
      select 1
      from public.delivery_notes
      where delivery_number ~ '^[0-9]+$'
        and delivery_number::bigint >= 25
    ) then
      raise exception 'Limpieza ya aplicada parcialmente: existen otros conduces con número 25 o mayor.';
    end if;

    perform setval('public.delivery_note_seq', 25, false);
    return;
  end if;

  if v_existing_targets <> cardinality(v_target_ids) then
    raise exception 'Limpieza cancelada: solo existen % de los % registros de prueba esperados.',
      v_existing_targets, cardinality(v_target_ids);
  end if;

  select count(*)
  into v_invalid_targets
  from public.delivery_notes
  where id = any(v_target_ids)
    and not (
      delivery_number in ('25', '26', '27', '28', '29', '30', '31', '32')
      and status = 'cancelled'
      and date = date '2026-08-27'
      and cancel_reason is null
    );

  if v_invalid_targets <> 0 then
    raise exception 'Limpieza cancelada: uno o más registros de prueba cambiaron o ya no están anulados.';
  end if;

  select count(*)
  into v_other_25_plus
  from public.delivery_notes
  where delivery_number ~ '^[0-9]+$'
    and delivery_number::bigint >= 25
    and not (id = any(v_target_ids));

  if v_other_25_plus <> 0 then
    raise exception 'Limpieza cancelada: existen % conduces adicionales con número 25 o mayor.', v_other_25_plus;
  end if;

  select count(*)
  into v_closed_period_targets
  from public.delivery_notes dn
  join public.monthly_closings mc
    on mc.year = extract(year from dn.date)::integer
   and mc.month = extract(month from dn.date)::integer
   and mc.status = 'closed'
  where dn.id = any(v_target_ids);

  if v_closed_period_targets <> 0 then
    raise exception 'Limpieza cancelada: uno o más registros pertenecen a un período cerrado.';
  end if;

  -- audit_logs.entity_id es la única referencia lógica a delivery_notes.
  delete from public.audit_logs
  where entity_type = 'delivery_note'
    and entity_id = any(v_target_ids::text[]);

  delete from public.delivery_notes
  where id = any(v_target_ids);

  if found then
    perform setval('public.delivery_note_seq', 25, false);
  else
    raise exception 'Limpieza cancelada: no se eliminó ningún conduce.';
  end if;
end;
$$;

comment on sequence public.delivery_note_seq is
  'Numeración global de conduces. Los anulados conservan su número; solo un borrado físico validado permite reutilizarlo.';

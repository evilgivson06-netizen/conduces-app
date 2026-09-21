-- Eliminación definitiva individual. Instalar esta función no elimina registros.
-- El índice único existente sigue evitando duplicados; al borrar la fila se
-- libera su número para esa fecha. La secuencia automática no se retrocede.
begin;

create or replace function public.delete_delivery_note(
  p_id uuid,
  p_delivery_number text,
  p_date date,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_note public.delivery_notes%rowtype;
begin
  if auth.uid() is null or public.current_role_name() is distinct from 'admin' then
    raise exception 'Solo un administrador puede eliminar conduces.' using errcode = '42501';
  end if;

  if length(coalesce(p_reason, '')) > 1000 then
    raise exception 'El motivo no puede superar los 1000 caracteres.' using errcode = '22023';
  end if;

  -- Serializa la comprobación con cierres/reaperturas, incluso si aún no
  -- existe una fila del mes. No puede cerrarse entre la revisión y el DELETE.
  lock table public.monthly_closings in share mode;
  select * into v_note from public.delivery_notes where id = p_id for update;
  if not found then
    raise exception 'El conduce ya no existe. Actualice la lista.' using errcode = 'P0002';
  end if;

  if v_note.delivery_number is distinct from p_delivery_number or v_note.date is distinct from p_date then
    raise exception 'El conduce cambió desde que lo abrió. Actualice la página y revise sus datos antes de eliminarlo.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.monthly_closings
    where year = extract(year from v_note.date)::int
      and month = extract(month from v_note.date)::int and status = 'closed'
  ) then
    raise exception 'PERIOD_CLOSED|%|%|Reabra el período antes de eliminar conduces.',
      extract(year from v_note.date)::int, extract(month from v_note.date)::int
      using errcode = 'PDCLS';
  end if;

  delete from public.delivery_notes where id = v_note.id;
  -- Auditoría y borrado son atómicos: si no se registra, no se elimina.
  insert into public.audit_logs (user_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'DELIVERY_DELETED', 'delivery_note', v_note.id::text,
    jsonb_build_object('delivery_number', v_note.delivery_number, 'date', v_note.date,
      'school_code', v_note.school_code_snapshot, 'ration_quantity', v_note.ration_quantity,
      'previous_status', v_note.status, 'reason', nullif(btrim(p_reason), '')));
  return true;
end;
$$;

-- El borrado directo queda cerrado aunque el proyecto tuviera una concesión
-- previa. La única vía permitida es la función controlada de arriba.
revoke delete on table public.delivery_notes from public, anon, authenticated;
revoke all on function public.delete_delivery_note(uuid, text, date, text) from public, anon;
grant execute on function public.delete_delivery_note(uuid, text, date, text) to authenticated;
comment on function public.delete_delivery_note(uuid, text, date, text) is
  'Elimina un conduce activo o anulado en un período abierto, solo admin, con auditoría atómica. Libera el número para reutilización manual.';
notify pgrst, 'reload schema';
commit;

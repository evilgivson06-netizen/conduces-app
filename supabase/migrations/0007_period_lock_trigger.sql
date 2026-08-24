-- =========================================================================
-- 0007_period_lock_trigger.sql
-- V2 — Fase 14/15/26/27: bloqueo REAL (a nivel de base de datos, no solo
-- de interfaz) de escrituras sobre conduces de un período cerrado.
--
-- Se aplica sin excepción de rol: ni siquiera un administrador puede
-- crear, editar, anular o mover la fecha de un conduce hacia/dentro de un
-- período cerrado. Debe reabrir el período primero (close_month/reopen_month
-- en 0006). Esto es intencional (Fase 15): mejora la auditoría al forzar
-- que toda modificación de un período cerrado quede precedida por una
-- reapertura explícita y motivada.
-- =========================================================================

create or replace function public.enforce_delivery_note_period_lock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_closed boolean;
  v_new_closed boolean;
begin
  if tg_op = 'UPDATE' then
    select exists (
      select 1 from public.monthly_closings mc
      where mc.year = extract(year from old.date)::int
        and mc.month = extract(month from old.date)::int
        and mc.status = 'closed'
    ) into v_old_closed;

    if v_old_closed then
      raise exception 'PERIOD_CLOSED|%|%|Este conduce pertenece a un período cerrado (%-%). Reabra el período antes de modificarlo.',
        extract(year from old.date)::int, extract(month from old.date)::int,
        extract(year from old.date)::int, lpad(extract(month from old.date)::text, 2, '0')
        using errcode = 'PDCLS';
    end if;
  end if;

  select exists (
    select 1 from public.monthly_closings mc
    where mc.year = extract(year from new.date)::int
      and mc.month = extract(month from new.date)::int
      and mc.status = 'closed'
  ) into v_new_closed;

  if v_new_closed then
    raise exception 'PERIOD_CLOSED|%|%|El período %-% está cerrado. Reabra el período antes de registrar o mover conduces a ese mes.',
      extract(year from new.date)::int, extract(month from new.date)::int,
      extract(year from new.date)::int, lpad(extract(month from new.date)::text, 2, '0')
      using errcode = 'PDCLS';
  end if;

  return new;
end;
$$;

comment on function public.enforce_delivery_note_period_lock() is
  'Bloquea INSERT/UPDATE en delivery_notes cuando la fecha (antigua o nueva) cae en un período cerrado. Aplica a todos los roles, incluido admin.';

drop trigger if exists delivery_notes_enforce_period_lock on public.delivery_notes;
create trigger delivery_notes_enforce_period_lock
  before insert or update on public.delivery_notes
  for each row execute function public.enforce_delivery_note_period_lock();

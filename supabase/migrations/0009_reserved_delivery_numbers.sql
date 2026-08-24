-- =========================================================================
-- 0009_reserved_delivery_numbers.sql
-- V2 — Fase 4: un número de conduce anulado queda reservado para siempre
-- en su fecha (no se libera para reutilizarse). Se reemplaza el índice
-- único PARCIAL (solo status='active') por uno TOTAL sobre (date,
-- delivery_number).
--
-- Seguridad ante datos existentes: si ya existieran combinaciones
-- (date, delivery_number) duplicadas por haberse reutilizado un número tras
-- anular (comportamiento permitido en la versión anterior del sistema), no
-- se destruye ni se corrige información automáticamente. En ese caso el
-- índice total no se puede crear y esta migración lo deja anotado con
-- RAISE NOTICE, conservando el índice parcial anterior como respaldo, para
-- que el usuario revise y corrija manualmente esos casos puntuales antes de
-- reintentar. Con los datos de ejemplo (0004) no hay ningún conflicto.
-- =========================================================================

do $$
declare
  v_conflicts integer;
begin
  select count(*) into v_conflicts
  from (
    select date, delivery_number
    from public.delivery_notes
    group by date, delivery_number
    having count(*) > 1
  ) as d;

  if v_conflicts > 0 then
    raise notice 'No se aplicó el índice único total (date, delivery_number): existen % combinación(es) duplicadas por datos previos a este cambio. Corríjalas manualmente (por ejemplo, cambiando el número del conduce más reciente) y vuelva a ejecutar esta migración para reforzar la reserva permanente de números.', v_conflicts;
  else
    if exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'delivery_notes_date_number_active_unique') then
      execute 'drop index public.delivery_notes_date_number_active_unique';
    end if;

    if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'delivery_notes_date_number_unique') then
      execute 'create unique index delivery_notes_date_number_unique on public.delivery_notes (date, delivery_number)';
    end if;

    execute 'comment on index public.delivery_notes_date_number_unique is ''Un número de conduce, una vez usado en una fecha, queda reservado permanentemente (incluso si el conduce se anula). No se reutiliza. Fase 4 V2.''';
  end if;
end $$;

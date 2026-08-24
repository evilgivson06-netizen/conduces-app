-- =========================================================================
-- 0006_monthly_closings.sql
-- V2: Cierre Mensual (trazabilidad contable). Tabla + agregados + RPCs de
-- cierre/reapertura. No modifica ni destruye datos existentes.
-- =========================================================================

-- -------------------------------------------------------------------------
-- monthly_closings: estado (abierto/cerrado) de cada período contable.
-- Una fila por (year, month). La ausencia de fila para un período implica
-- "abierto" (no hace falta pre-poblar todos los meses posibles).
-- -------------------------------------------------------------------------
create table if not exists public.monthly_closings (
  id uuid primary key default gen_random_uuid(),
  year integer not null check (year between 2000 and 2100),
  month integer not null check (month between 1 and 12),
  status text not null default 'open' check (status in ('open', 'closed')),
  closed_at timestamptz,
  closed_by uuid,
  reopened_at timestamptz,
  reopened_by uuid,
  reopen_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint monthly_closings_year_month_unique unique (year, month),
  constraint monthly_closings_closed_by_fkey foreign key (closed_by) references public.profiles (id),
  constraint monthly_closings_reopened_by_fkey foreign key (reopened_by) references public.profiles (id)
);

comment on table public.monthly_closings is
  'Estado de cierre contable por mes. El índice único (year, month) ya sirve como índice de consulta: no se agrega uno adicional.';

drop trigger if exists monthly_closings_set_updated_at on public.monthly_closings;
create trigger monthly_closings_set_updated_at
  before update on public.monthly_closings
  for each row execute function public.set_updated_at();

alter table public.monthly_closings enable row level security;

-- Solo lectura vía RLS/grants directos. Los únicos caminos de escritura son
-- las funciones close_month()/reopen_month() (SECURITY DEFINER, más abajo):
-- ni siquiera un admin puede hacer un UPDATE/INSERT directo a esta tabla
-- desde el cliente, porque no se concede el privilegio.
grant select on public.monthly_closings to authenticated;

drop policy if exists monthly_closings_select on public.monthly_closings;
create policy monthly_closings_select on public.monthly_closings
  for select
  using (auth.uid() is not null);

-- -------------------------------------------------------------------------
-- Agregados mensuales reutilizables: una sola función sirve tanto al
-- resumen de Cierre Mensual como a la comparación con el mes anterior y al
-- Historial de Cierres (evita reimplementar la misma suma/agrupación en
-- varios lugares).
-- -------------------------------------------------------------------------
create or replace function public.get_monthly_closings_overview()
returns table (
  year integer,
  month integer,
  total_conduces bigint,
  total_raciones bigint,
  schools_served bigint,
  days_with_deliveries bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    extract(year from date)::int as year,
    extract(month from date)::int as month,
    count(*) filter (where status = 'active') as total_conduces,
    coalesce(sum(ration_quantity) filter (where status = 'active'), 0) as total_raciones,
    count(distinct school_id) filter (where status = 'active') as schools_served,
    count(distinct date) filter (where status = 'active') as days_with_deliveries
  from public.delivery_notes
  group by 1, 2;
$$;

grant execute on function public.get_monthly_closings_overview() to authenticated;

-- -------------------------------------------------------------------------
-- Validación previa al cierre (Fase 25): aunque las restricciones de la
-- tabla ya impiden la mayoría de estos casos, se valida explícitamente y
-- se listan los registros problemáticos en vez de solo rechazar el cierre.
-- -------------------------------------------------------------------------
create or replace function public.close_month(p_year integer, p_month integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date_from date;
  v_date_to date;
  v_problems jsonb;
  v_problem_count integer;
begin
  if public.current_role_name() is distinct from 'admin' then
    raise exception 'Solo un administrador puede cerrar un período contable.' using errcode = '42501';
  end if;

  if p_month < 1 or p_month > 12 then
    raise exception 'Mes inválido.' using errcode = '22023';
  end if;

  v_date_from := make_date(p_year, p_month, 1);
  v_date_to := (v_date_from + interval '1 month' - interval '1 day')::date;

  select jsonb_agg(jsonb_build_object('id', id, 'date', date, 'deliveryNumber', delivery_number, 'reason', reason)),
         count(*)
  into v_problems, v_problem_count
  from (
    select
      id, date, delivery_number,
      case
        when ration_quantity is null or ration_quantity <= 0 then 'Cantidad de raciones inválida'
        when delivery_number is null or btrim(delivery_number) = '' then 'Número de conduce vacío'
        when school_code_snapshot is null or btrim(school_code_snapshot) = '' then 'Código de centro vacío'
        when date is null then 'Fecha inválida'
        else 'Registro inválido'
      end as reason
    from public.delivery_notes
    where date between v_date_from and v_date_to
      and status = 'active'
      and (
        ration_quantity is null or ration_quantity <= 0
        or delivery_number is null or btrim(delivery_number) = ''
        or school_code_snapshot is null or btrim(school_code_snapshot) = ''
        or date is null
      )
  ) as problem_rows;

  if coalesce(v_problem_count, 0) > 0 then
    return jsonb_build_object(
      'success', false,
      'message', 'No es posible cerrar el período: existen registros que requieren revisión.',
      'problems', v_problems
    );
  end if;

  insert into public.monthly_closings (year, month, status, closed_at, closed_by)
  values (p_year, p_month, 'closed', now(), auth.uid())
  on conflict (year, month)
  do update set status = 'closed', closed_at = now(), closed_by = auth.uid(), updated_at = now();

  return jsonb_build_object('success', true, 'message', 'Período cerrado correctamente.');
end;
$$;

comment on function public.close_month(integer, integer) is
  'Cierra un período contable tras validar que no existan registros activos inconsistentes. Solo admin.';

-- -------------------------------------------------------------------------
-- Reapertura: exige motivo (>= 5 caracteres) y queda registrada en la
-- propia fila (reopened_at/reopened_by/reopen_reason) además del audit_log
-- que registra la capa de aplicación.
-- -------------------------------------------------------------------------
create or replace function public.reopen_month(p_year integer, p_month integer, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_status text;
begin
  if public.current_role_name() is distinct from 'admin' then
    raise exception 'Solo un administrador puede reabrir un período contable.' using errcode = '42501';
  end if;

  if p_reason is null or length(btrim(p_reason)) < 5 then
    raise exception 'Debe indicar un motivo de reapertura de al menos 5 caracteres.' using errcode = '22023';
  end if;

  select status into v_current_status from public.monthly_closings where year = p_year and month = p_month;

  if v_current_status is distinct from 'closed' then
    return jsonb_build_object('success', false, 'message', 'Este período no está cerrado actualmente.');
  end if;

  update public.monthly_closings
  set status = 'open', reopened_at = now(), reopened_by = auth.uid(), reopen_reason = btrim(p_reason), updated_at = now()
  where year = p_year and month = p_month;

  return jsonb_build_object('success', true, 'message', 'Período reabierto correctamente.');
end;
$$;

comment on function public.reopen_month(integer, integer, text) is
  'Reabre un período contable cerrado. Exige motivo. Solo admin.';

grant execute on function public.close_month(integer, integer) to authenticated;
grant execute on function public.reopen_month(integer, integer, text) to authenticated;

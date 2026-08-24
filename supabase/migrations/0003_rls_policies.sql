-- =========================================================================
-- 0003_rls_policies.sql
-- Row Level Security: nunca confiar solo en la validación del frontend.
-- Roles de aplicación: admin, digitador, consulta (ver public.profiles.role).
-- =========================================================================

alter table public.profiles enable row level security;
alter table public.schools enable row level security;
alter table public.menus enable row level security;
alter table public.delivery_notes enable row level security;
alter table public.company_settings enable row level security;
alter table public.audit_logs enable row level security;

grant usage on schema public to authenticated;

-- -------------------------------------------------------------------------
-- profiles
-- -------------------------------------------------------------------------
grant select, update on public.profiles to authenticated;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select
  using (id = auth.uid() or public.current_role_name() = 'admin');

drop policy if exists profiles_update_admin_only on public.profiles;
create policy profiles_update_admin_only on public.profiles
  for update
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- -------------------------------------------------------------------------
-- schools: todos los roles autenticados leen; solo admin escribe.
-- -------------------------------------------------------------------------
grant select, insert, update on public.schools to authenticated;

drop policy if exists schools_select on public.schools;
create policy schools_select on public.schools
  for select
  using (auth.uid() is not null);

drop policy if exists schools_insert_admin on public.schools;
create policy schools_insert_admin on public.schools
  for insert
  with check (public.current_role_name() = 'admin');

drop policy if exists schools_update_admin on public.schools;
create policy schools_update_admin on public.schools
  for update
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- Sin policy de DELETE: los centros nunca se eliminan físicamente, solo se
-- desactivan (columna active) para no romper el historial de conduces.

-- -------------------------------------------------------------------------
-- menus
-- -------------------------------------------------------------------------
grant select, insert, update on public.menus to authenticated;

drop policy if exists menus_select on public.menus;
create policy menus_select on public.menus
  for select
  using (auth.uid() is not null);

drop policy if exists menus_write_admin on public.menus;
create policy menus_write_admin on public.menus
  for insert
  with check (public.current_role_name() = 'admin');

drop policy if exists menus_update_admin on public.menus;
create policy menus_update_admin on public.menus
  for update
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- -------------------------------------------------------------------------
-- delivery_notes: admin y digitador crean/editan; solo admin anula.
-- Sin policy de DELETE en absoluto: la trazabilidad contable exige
-- conservar el histórico. "Eliminar" en la UI = anular (status=cancelled).
-- -------------------------------------------------------------------------
grant select, insert, update on public.delivery_notes to authenticated;

drop policy if exists delivery_notes_select on public.delivery_notes;
create policy delivery_notes_select on public.delivery_notes
  for select
  using (auth.uid() is not null);

drop policy if exists delivery_notes_insert on public.delivery_notes;
create policy delivery_notes_insert on public.delivery_notes
  for insert
  with check (public.current_role_name() in ('admin', 'digitador'));

drop policy if exists delivery_notes_update on public.delivery_notes;
create policy delivery_notes_update on public.delivery_notes
  for update
  using (public.current_role_name() in ('admin', 'digitador'))
  with check (
    public.current_role_name() = 'admin'
    or (public.current_role_name() = 'digitador' and status = 'active')
  );

-- -------------------------------------------------------------------------
-- company_settings
-- -------------------------------------------------------------------------
grant select, insert, update on public.company_settings to authenticated;

drop policy if exists company_settings_select on public.company_settings;
create policy company_settings_select on public.company_settings
  for select
  using (auth.uid() is not null);

drop policy if exists company_settings_write_admin on public.company_settings;
create policy company_settings_write_admin on public.company_settings
  for insert
  with check (public.current_role_name() = 'admin');

drop policy if exists company_settings_update_admin on public.company_settings;
create policy company_settings_update_admin on public.company_settings
  for update
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- -------------------------------------------------------------------------
-- audit_logs: bitácora — cualquier usuario autenticado puede insertar su
-- propia acción; solo admin puede leer el histórico completo.
-- -------------------------------------------------------------------------
grant select, insert on public.audit_logs to authenticated;

drop policy if exists audit_logs_select_admin on public.audit_logs;
create policy audit_logs_select_admin on public.audit_logs
  for select
  using (public.current_role_name() = 'admin');

drop policy if exists audit_logs_insert_self on public.audit_logs;
create policy audit_logs_insert_self on public.audit_logs
  for insert
  with check (user_id = auth.uid());

-- -------------------------------------------------------------------------
-- Funciones RPC
-- -------------------------------------------------------------------------
grant execute on function public.current_role_name() to authenticated;
grant execute on function public.next_delivery_number() to authenticated;
grant execute on function public.next_delivery_number_preview() to authenticated;
grant execute on function public.create_delivery_notes_batch(jsonb) to authenticated;
grant execute on function public.admin_set_next_delivery_number(integer) to authenticated;

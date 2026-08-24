-- =========================================================================
-- 0010_profile_names_helper.sql
-- V2 — corrección encontrada al construir Cierre Mensual/Historial: la
-- política RLS de `profiles` (0003) solo deja ver la fila propia o, si el
-- usuario es admin, cualquiera. Eso es correcto para el propósito original
-- (perfil del usuario), pero rompe un caso nuevo: la pantalla de Cierre
-- Mensual/Historial de Cierres es visible para TODOS los roles (incluido
-- consulta, que legítimamente puede ver reportes) y necesita mostrar
-- "Cerrado por <nombre>" — el nombre de OTRO usuario (quien cerró el mes),
-- no el propio.
--
-- En vez de debilitar la política de `profiles` (que sí debe seguir
-- restringida por completo), se agrega una función mínima que expone
-- ÚNICAMENTE id + full_name, nunca el resto de la fila (role, email, etc.).
-- =========================================================================

create or replace function public.get_profile_names(p_ids uuid[])
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = public
as $$
  select id, full_name from public.profiles where id = any(p_ids);
$$;

comment on function public.get_profile_names(uuid[]) is
  'Expone solo (id, full_name) de cualquier usuario, para mostrar "cerrado por"/"reabierto por" a cualquier rol sin ampliar el acceso de lectura completo a la tabla profiles.';

grant execute on function public.get_profile_names(uuid[]) to authenticated;

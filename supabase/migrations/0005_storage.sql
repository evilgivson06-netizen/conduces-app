-- =========================================================================
-- 0005_storage.sql
-- Bucket de almacenamiento para el logo de la empresa (Configuración > Empresa).
-- =========================================================================

insert into storage.buckets (id, name, public)
values ('company-assets', 'company-assets', true)
on conflict (id) do nothing;

-- Lectura pública (necesaria para mostrar el logo en el PDF y en la app sin autenticación adicional).
drop policy if exists "company-assets public read" on storage.objects;
create policy "company-assets public read"
  on storage.objects for select
  using (bucket_id = 'company-assets');

-- Solo administradores pueden subir/actualizar/eliminar el logo.
drop policy if exists "company-assets admin insert" on storage.objects;
create policy "company-assets admin insert"
  on storage.objects for insert
  with check (bucket_id = 'company-assets' and public.current_role_name() = 'admin');

drop policy if exists "company-assets admin update" on storage.objects;
create policy "company-assets admin update"
  on storage.objects for update
  using (bucket_id = 'company-assets' and public.current_role_name() = 'admin')
  with check (bucket_id = 'company-assets' and public.current_role_name() = 'admin');

drop policy if exists "company-assets admin delete" on storage.objects;
create policy "company-assets admin delete"
  on storage.objects for delete
  using (bucket_id = 'company-assets' and public.current_role_name() = 'admin');

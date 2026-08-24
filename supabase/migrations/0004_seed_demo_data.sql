-- =========================================================================
-- 0004_seed_demo_data.sql
-- Datos de demostración: empresa, centros y conduces de ejemplo.
-- Es seguro volver a ejecutar este archivo (usa ON CONFLICT DO NOTHING/UPDATE).
-- =========================================================================

-- Configuración de empresa (fila única).
insert into public.company_settings (id, company_name, rnc, phone, email, address, date_format)
values (1, 'DAMLAU SRL.', '1-30-00000-1', '809-000-0000', 'contacto@damlau.com.do', 'Santo Domingo, República Dominicana', 'DD/MM/YYYY')
on conflict (id) do nothing;

-- Menú de ejemplo reutilizable.
insert into public.menus (name, description, active)
values (
  'Menú 1',
  E'Arroz con vegetales / Muslo de pollo guisado / Ensalada de tomate y pepino.\nPostre: 1 Guineo maduro mediano o mandarina.',
  true
)
on conflict do nothing;

-- Centros escolares de demostración.
insert into public.schools (code, name, director, phone, address, province, municipality, regional_district, default_rations, active)
values
  ('04540', 'ESCUELA PROF. JESUS MEJIA MEJIA', null, null, null, 'Monte Plata', 'Monte Plata', '1704', 39, true),
  ('04542', 'ESCUELA PROF. MANUEL E. OLMOS ROBLES', null, null, null, 'Monte Plata', 'Monte Plata', '1704', 24, true),
  ('04544', 'ESCUELA AMAURYS GERMAN ARISTY', null, null, null, 'Monte Plata', 'Monte Plata', '1704', 29, true),
  ('14234', 'POLITECNICO CIUDAD DEL CONOCIMIENTO', null, null, null, 'Monte Plata', 'Monte Plata', '1704', 731, true),
  ('04520', 'ESCUELA PLAZA CACIQUE', null, null, null, 'Monte Plata', 'Monte Plata', '1704', 67, true),
  ('04521', 'ESCUELA SABANA LARGA', null, null, null, 'Monte Plata', 'Monte Plata', '1704', 57, true),
  ('04600', 'ESCUELA ANDRES BELLO', null, null, 'HATO SAN PEDRO', 'Monte Plata', 'Monte Plata', '1704', 161, true)
on conflict (code) do nothing;

-- Conduces de demostración (26 y 27 de agosto). Los snapshots se completan
-- automáticamente por el trigger delivery_notes_set_snapshot.
insert into public.delivery_notes (delivery_number, date, school_id, ration_quantity, service_type, menu_id, product_description)
select v.delivery_number, v.date::date, s.id, v.ration_quantity,
       'Raciones de Almuerzo Escolar con Postre',
       (select id from public.menus where name = 'Menú 1' limit 1),
       (select description from public.menus where name = 'Menú 1' limit 1)
from (values
  ('001', '2026-08-26', '04540', 39),
  ('002', '2026-08-26', '04542', 24),
  ('003', '2026-08-26', '04544', 29),
  ('004', '2026-08-26', '14234', 731),
  ('005', '2026-08-26', '04520', 67),
  ('006', '2026-08-26', '04521', 57),
  ('007', '2026-08-27', '04540', 39),
  ('008', '2026-08-27', '04542', 24),
  ('009', '2026-08-27', '04544', 29),
  ('010', '2026-08-27', '14234', 731),
  ('011', '2026-08-27', '04520', 67),
  ('012', '2026-08-27', '04521', 57)
) as v(delivery_number, date, code, ration_quantity)
join public.schools s on s.code = v.code
where not exists (
  select 1 from public.delivery_notes dn
  where dn.date = v.date::date and dn.delivery_number = v.delivery_number
);

-- Deja la secuencia de numeración lista para continuar después del 012.
select setval('public.delivery_note_seq', 12, true);

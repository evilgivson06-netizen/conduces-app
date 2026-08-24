# Base de datos — Supabase / PostgreSQL

## 1. Crear el proyecto

1. Crea una cuenta y un proyecto nuevo en [supabase.com](https://supabase.com).
2. Copia la **Project URL** y la **anon public key** desde *Project Settings → API*.
3. Copia también la **service_role key** (solo se usa en scripts administrativos, nunca en el navegador).

## 2. Ejecutar las migraciones

Los archivos en `supabase/migrations/` deben ejecutarse **en orden**. Dos formas de hacerlo:

### Opción A — Panel de Supabase (más simple)

Abre *SQL Editor* en el panel de Supabase y pega el contenido de cada archivo, uno por uno, en este orden:

1. `0001_extensions_and_tables.sql`
2. `0002_functions_and_triggers.sql`
3. `0003_rls_policies.sql`
4. `0004_seed_demo_data.sql` (opcional — datos de ejemplo para probar el sistema)
5. `0005_storage.sql` (bucket público `company-assets` para el logo de la empresa)
6. `0006_monthly_closings.sql` (tabla `monthly_closings` + RPCs `close_month`/`reopen_month`/`get_monthly_closings_overview` del Cierre Mensual)
7. `0007_period_lock_trigger.sql` (bloqueo real, a nivel de base de datos, de escrituras sobre conduces de un período cerrado)
8. `0008_security_hardening.sql` (corrige el hueco de reactivación por `digitador`, restringe la numeración a admin/digitador, refuerza el Registro Rápido)
9. `0009_reserved_delivery_numbers.sql` (los números de conduce anulados quedan reservados permanentemente, no se reutilizan)
10. `0010_profile_names_helper.sql` (permite mostrar "Cerrado por"/"Reabierto por" a cualquier rol sin ampliar el acceso de lectura a `profiles`)

**¿Ya tienes una base de datos con `0001`–`0005` aplicadas?** No hace falta rehacer nada de
eso ni recrear el proyecto: ejecuta únicamente `0006` a `0010`, en ese orden. Todas están
escritas para ser seguras sobre datos ya existentes (usan `create or replace`, `if not
exists`, `on conflict`, y en el caso de `0009` incluso se salta a sí misma con un aviso si
detecta datos previos incompatibles en vez de fallar o corromper algo — ver el comentario
al inicio de ese archivo).

**Antes de ejecutar `0006`–`0010` en un proyecto de producción**, toma un respaldo (ver la
sección 5 más abajo). Ninguna de estas migraciones borra datos, pero un respaldo previo es
buena práctica siempre que se cambian políticas RLS y restricciones de la base de datos.

### Opción B — Supabase CLI

```bash
npm install -g supabase
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase db push
```

## 3. Crear el primer usuario administrador

Las políticas RLS exigen que todo usuario tenga una fila en `profiles` con `role = 'admin'`
para poder gestionar centros, configuración y anular conduces. El script `scripts/seed-admin.ts`
crea ese usuario automáticamente:

```bash
cp .env.example .env.local
# completa NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY
npm install
npm run seed:admin -- --email=admin@tuempresa.com --password="unaClaveSegura123" --name="Administrador"
```

Alternativamente puedes crear el usuario manualmente desde *Authentication → Users → Add user*
en el panel de Supabase, y luego ejecutar en el SQL Editor:

```sql
update public.profiles set role = 'admin' where email = 'admin@tuempresa.com';
```

## 4. Verificar RLS

Con RLS activo (ya viene habilitado desde `0003_rls_policies.sql`), prueba iniciar sesión
con el usuario admin y confirma que puedes ver el Dashboard, Centros y Conduces. Si creas
usuarios adicionales con rol `digitador` o `consulta` (cambiando la columna `role` en
`profiles`), verás que la interfaz oculta las opciones que no les corresponden, y que
Postgres rechaza cualquier intento de escritura no autorizada aunque alguien manipule
las peticiones desde el navegador.

## 5. Respaldo (backup)

Supabase realiza respaldos automáticos diarios en los planes Pro y superiores. Para un
respaldo manual bajo demanda:

```bash
supabase db dump --project-ref TU_PROJECT_REF -f backup_$(date +%Y%m%d).sql
```

Guarda ese archivo fuera de Supabase (almacenamiento propio, S3, disco local cifrado, etc.).
Nunca dependas solo del navegador para conservar información: todo el estado vive en
PostgreSQL, no en `localStorage` ni en memoria del cliente.

## 6. Regenerar tipos TypeScript (recomendado)

Una vez tengas el proyecto enlazado:

```bash
npx supabase gen types typescript --project-id TU_PROJECT_ID > types/database.types.ts
```

Esto sustituye el archivo escrito a mano en este repositorio por uno generado directamente
desde tu esquema real, evitando desincronizaciones futuras.

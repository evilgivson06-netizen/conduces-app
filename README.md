# Sistema de Control de Conduces

Aplicación para gestionar la entrega de raciones de almuerzo escolar (conduces) a centros
educativos: registro diario, consulta de historial, reportes consolidados, impresión y
exportación a PDF/Excel.

## Stack técnico

- **Next.js 14** (App Router, Server Components + Server Actions) + **TypeScript estricto**
- **Tailwind CSS** + componentes propios estilo shadcn/ui (Radix UI debajo)
- **Supabase** (PostgreSQL + Auth + Row Level Security + Storage)
- **React Hook Form + Zod** para validación de formularios (cliente y servidor)
- **@react-pdf/renderer** para generar los PDF (conduce individual y relación general) con
  paginación automática y encabezados repetidos
- **SheetJS (xlsx)** para exportar a Excel conservando ceros iniciales en códigos y números

Estas decisiones y sus alternativas se explican en `docs/DECISIONES.md`.

## Puesta en marcha rápida

```bash
npm install
cp .env.example .env.local   # completa tus credenciales de Supabase (ver supabase/README.md)
npm run dev
```

Abre http://localhost:3000 — te redirige a `/login`.

## Antes de poder iniciar sesión

Esta aplicación no funciona "de fábrica" sin una base de datos: necesitas tu propio proyecto
de Supabase. Sigue **`supabase/README.md`** paso a paso; en resumen:

1. Crea un proyecto en supabase.com y copia sus credenciales a `.env.local`.
2. Ejecuta los 10 archivos SQL de `supabase/migrations/` en orden (panel de Supabase o CLI).
3. Crea tu usuario administrador con `npm run seed:admin -- --email=... --password=... --name=...`.

El paso 2 (con `0004_seed_demo_data.sql`) además carga los centros y conduces de ejemplo
descritos más abajo, para que puedas probar el sistema de inmediato. Si ya tenías el
proyecto corriendo con una versión anterior (solo `0001`–`0005` aplicadas), no hace falta
recrear nada: basta con ejecutar `0006` a `0010` — ver el detalle exacto en
`supabase/README.md`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción (falla si hay errores de TypeScript/ESLint) |
| `npm run start` | Sirve el build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run seed:admin` | Crea/actualiza el primer usuario administrador |

## Variables de entorno

Ver `.env.example`. Nunca commitees `.env.local` ni la `SUPABASE_SERVICE_ROLE_KEY` real —
esa clave solo se usa en `scripts/seed-admin.ts`, nunca en el navegador ni en código que
corra en el cliente.

## Despliegue

Cualquier plataforma compatible con Next.js 14 (App Router + Server Actions) funciona,
por ejemplo Vercel:

1. Sube el repositorio a GitHub/GitLab.
2. Importa el proyecto en Vercel.
3. Define las 3 variables de entorno de Supabase en la configuración del proyecto
   (Production y Preview).
4. Despliega. No se requiere configuración adicional: no hay servidor propio que mantener
   más allá de Supabase.

Recomendado: fija la variable de entorno `TZ=America/Santo_Domingo` en la plataforma de
despliegue para que los procesos de servidor (si alguno depende de la hora del sistema)
coincidan con la operación. La app ya calcula "hoy" explícitamente en esa zona horaria
para el Dashboard y Nuevo Conduce (ver `lib/utils.ts` → `todayIsoInTimezone`), así que esto
es un refuerzo, no un requisito estricto.

## Usuario y datos de demostración

- **Usuario admin**: el que crees con `npm run seed:admin`. No hay credenciales
  hardcodeadas en el código.
- **Centros y conduces demo**: incluidos en `supabase/migrations/0004_seed_demo_data.sql`
  (7 centros, 12 conduces de ejemplo del 26 y 27 de agosto). Es opcional — omite ese
  archivo si prefieres empezar con la base de datos vacía.

Para crear usuarios adicionales con rol `digitador` o `consulta`, créalos desde
*Authentication → Users* en el panel de Supabase y luego ajusta su rol:

```sql
update public.profiles set role = 'digitador' where email = 'usuario@empresa.com';
```

## Roles

| Rol | Puede |
|---|---|
| **admin** | Todo: centros, conduces, anular, reactivar, cerrar/reabrir meses, configuración, reportes |
| **digitador** | Crear/editar conduces en períodos ABIERTOS, consultar, imprimir. No anula, no reactiva, no cierra ni reabre meses, no toca Centros ni Configuración |
| **consulta** | Solo ver reportes y listados. No puede ni siquiera solicitar/previsualizar el próximo número de conduce |

La interfaz oculta lo que cada rol no puede hacer, pero la protección real está en las
políticas RLS y funciones de Postgres (`supabase/migrations/0003_rls_policies.sql` y
`0008_security_hardening.sql`): aunque alguien manipule las peticiones del navegador, la
base de datos rechaza la escritura no autorizada. El bloqueo de períodos cerrados
(`0007_period_lock_trigger.sql`) va un paso más allá: aplica **sin excepción de rol**, así
que ni siquiera un administrador puede modificar un conduce de un mes cerrado sin antes
reabrir el período explícitamente (ver "Cierre Mensual" abajo).

## Cierre Mensual

Sistema de cierre contable mensual, pensado para el flujo real de la empresa: se registran
conduces durante el mes, y al terminarlo se revisa, se exportan los reportes definitivos y
se "cierra" el período para protegerlo de cambios accidentales.

1. **Elegir el período** — Sidebar → *Reportes* → *Cierre Mensual*. Selecciona Mes y Año
   (por ejemplo, Agosto 2026); el sistema calcula automáticamente el rango exacto
   (01/08/2026 al 31/08/2026, respetando meses de 28 a 31 días y años bisiestos).
2. **Revisar los totales** — tarjetas con Total de Conduces, Total de Raciones, Centros
   Atendidos, Días con Entregas, Promedio Diario y Promedio por Conduce, más la comparación
   con el mes anterior (diferencia y variación %). También se listan el detalle completo de
   conduces del mes, el resumen por centro escolar y el resumen por día.
3. **Descargar PDF/Excel si se desea** — botones *Generar PDF Mensual* (documento paginado,
   con encabezados repetidos y numeración de páginas) y *Exportar Excel* (4 hojas: Resumen,
   Conduces, Por Centro, Por Día; los códigos y números de conduce se exportan siempre como
   texto, sin perder ceros a la izquierda). También hay un botón *Imprimir* con una vista
   limpia, sin sidebar ni controles.
4. **Cerrar el mes** — botón *Cerrar Mes* (solo administrador). Antes de cerrar, el sistema
   valida que no haya registros con cantidades inválidas, códigos vacíos, números de
   conduce vacíos o fechas inválidas; si encuentra alguno, no cierra el período y muestra
   exactamente cuáles hay que revisar.
5. **Qué significa un período cerrado** — a partir de ese momento, ningún conduce de ese mes
   se puede crear, editar, anular ni reactivar — ni siquiera un administrador puede hacerlo
   directamente. Esta restricción vive en la base de datos (no solo en botones ocultos de la
   interfaz), así que aplica también si alguien intenta manipular la petición directamente
   contra Supabase.
6. **Cómo reabrir** — botón *Reabrir Mes* (solo administrador), visible cuando el período
   está cerrado. Exige escribir un **motivo de reapertura** (mínimo 5 caracteres, por
   ejemplo "Corrección del conduce 00452 por diferencia en cantidad"). Tras reabrir, el
   período vuelve a estar abierto y ya se pueden hacer las correcciones necesarias; al
   terminar, se cierra de nuevo repitiendo el paso 4.
7. **Por qué se exige un motivo** — para dejar rastro de auditoría: cualquier corrección a
   un período ya cerrado queda documentada (quién reabrió, cuándo y por qué), en vez de
   permitir ediciones silenciosas sobre datos que ya se consideraban definitivos.
8. **Cómo consultar el historial** — Sidebar → *Reportes* → *Historial de Cierres* lista
   todos los períodos (abiertos y cerrados) con sus totales, quién cerró cada uno y cuándo,
   con accesos directos para Ver, Imprimir, descargar PDF o Excel de cualquier período
   pasado sin tener que volver a seleccionarlo manualmente.

Todo lo anterior queda registrado en *Configuración → Auditoría* (`MONTH_CLOSED`,
`MONTH_REOPENED`, y también `DELIVERY_CREATED`/`DELIVERY_UPDATED`/`DELIVERY_CANCELLED`/
`DELIVERY_REACTIVATED` para cada conduce individual).

## Respaldo (backup)

Ver la sección "Respaldo" en `supabase/README.md`. Resumen: Supabase respalda
automáticamente en planes pagos; para un respaldo manual usa
`supabase db dump --project-ref TU_PROJECT_REF -f backup.sql`. Todo el estado vive en
PostgreSQL — nada crítico se guarda solo en el navegador. **Recomendado**: toma un respaldo
antes de aplicar las migraciones `0006`–`0010` sobre una base de datos de producción, aunque
ninguna de ellas borra datos existentes.

## Guía rápida para el usuario final

**Registrar un conduce (menos de 10 segundos):**
1. Sidebar → *Nuevo Conduce*.
2. La fecha ya viene con el día de hoy; el número de conduce se genera solo.
3. En "Código del Centro" escribe el código (o el nombre) y selecciónalo — se completan
   Centro, Director, Teléfono, Dirección, Municipio y Regional automáticamente, y las
   raciones toman el valor habitual del centro.
4. Verifica la cantidad, pulsa **Guardar Conduce**.
5. Desde la pantalla de confirmación puedes crear otro conduce, ver, imprimir o descargar
   el PDF del que acabas de guardar.

**Registrar muchos conduces del mismo día:** Sidebar → *Conduces* → *Registro Rápido*.
Escribe el código de cada centro (el nombre se completa solo) y pulsa **Guardar todos**:
se guardan todos juntos o ninguno si algo falla, y el sistema te dice exactamente qué pasó.

**Buscar y filtrar:** en *Conduces*, usa el buscador (número, código o nombre del centro)
o el botón *Filtros* para fecha, código, centro o número exactos. *Limpiar filtros* lo
resetea todo.

**Trasladar conduces entre instalaciones:** con una cuenta administradora activa,
ve a *Conduces* y selecciona **Exportar todos a Excel**. El archivo `.xlsx` incluye
activos y anulados de todo el historial. En la otra instalación de Conduces App,
abre *Conduces → Importar Excel*, selecciona el archivo y confirma. Conserva la hoja
`Conduces` y los números y códigos en formato texto.

La instalación de destino debe tener registrados los mismos códigos de centro y
aplicada la migración `0009` con su índice único. El importador conserva los registros
ya existentes con el mismo número y fecha. Solo inserta nuevos registros en períodos
abiertos. Procesa 25 filas por lote. Si un lote falla, corrige la causa y vuelve a
usar el mismo archivo: los lotes ya guardados se omiten. El destino genera sus
propios identificadores, datos del centro y auditoría. El Excel traslada los
conduces y sus campos operativos, y el respaldo de Supabase cubre los usuarios,
catálogos, cierres, archivos y demás datos de la instalación.

**Reportes:** Sidebar → *Reportes* → elige Relación General, Por Centro, Resumen Mensual
(vista rápida, solo consulta), Cierre Mensual (revisión completa + cierre/reapertura
contable) o Historial de Cierres. Cada uno tiene botones para Imprimir, Exportar Excel y
Descargar PDF donde aplica.

**Eliminar un conduce:** solo el administrador puede hacerlo, desde el detalle del conduce o
el menú de acciones en la tabla (⋯ → Eliminar definitivamente). El registro desaparece de
los listados y reportes, la auditoría conserva el evento y el número queda disponible para
volver a usarlo seleccionando el modo Manual. Los períodos cerrados deben reabrirse primero.

## Estructura del proyecto

```text
/app                    rutas (App Router): (auth)/login, (app)/dashboard|conduces|centros|reportes|configuracion
/actions                Server Actions (mutaciones + validación de servidor)
/services                capa de acceso a datos (Supabase) reutilizada por actions y Server Components
/components/ui           primitivos estilo shadcn/ui
/components/{conduces,centros,reportes,configuracion,layout,shared,pdf}
/components/reportes/{cierre-mensual,historial-cierres}   Cierre Mensual e Historial de Cierres
/lib                     supabase client/server, validadores Zod, utils, permisos, export a Excel, audit-actions, db-errors
/hooks                   hooks de cliente reutilizables
/types                   tipos de dominio + tipos generados a mano del esquema
/supabase/migrations     SQL: esquema, funciones/RPC, RLS, datos demo, storage, cierre mensual (0006-0010)
/scripts                 scripts administrativos (crear usuario admin)
```

## Cambios de la versión 2 (resumen)

- **Cierre Mensual y Historial de Cierres** — ver la sección dedicada arriba.
- **Corrección de seguridad**: un `digitador` ya no puede reactivar un conduce anulado
  manipulando la petición directamente contra Supabase (antes solo estaba oculto en la
  interfaz; ahora la política RLS lo impide).
- **Numeración de conduces**: el rol `consulta` ya no puede solicitar ni previsualizar el
  próximo número directamente contra el RPC.
- **Números de conduce anulados**: quedan reservados permanentemente para su fecha; ya no
  se pueden reutilizar.
- **Bloqueo real de períodos cerrados**: a nivel de base de datos, aplica a todos los roles.
- **Auditoría ampliada**: se registran `MONTH_CLOSED`, `MONTH_REOPENED`,
  `DELIVERY_REACTIVATED`, y ahora también los cambios de Menús (antes no se auditaban).
- **Mensajes de error más claros**: en vez de mensajes crudos de Postgres, la aplicación
  traduce los errores conocidos a español entendible (`lib/db-errors.ts`).

Para el detalle técnico de cada decisión, ver `docs/DECISIONES.md`.

## Limitaciones conocidas de esta primera versión

- El campo "Formato de fecha" en Configuración se guarda, pero la interfaz siempre
  muestra las fechas en DD/MM/YYYY (no se propaga aún a cada pantalla). Queda como
  extensión futura antes de exponerlo como si ya cambiara todo el sistema.
- La generación de PDF ocurre en el navegador; para relaciones generales con miles de
  filas puede tardar unos segundos. Para volúmenes muy grandes, una futura versión podría
  generar el PDF en el servidor.
- La importación de centros lee los códigos como texto, pero si el Excel de origen ya
  guardó el código como número (perdiendo el cero inicial), no hay forma de recuperar ese
  cero — hay que formatear esa columna como texto en Excel antes de escribir los códigos.

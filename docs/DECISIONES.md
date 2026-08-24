# Decisiones técnicas principales

Este documento explica las decisiones de arquitectura tomadas al construir el sistema y
por qué, cuando se apartan o concretan algo del pedido original.

## 1. Next.js 14 (no 15) con App Router

Se fijó Next.js 14 en lugar de la última versión disponible para maximizar la estabilidad
del ecosistema usado (Supabase SSR, Radix UI, react-hook-form) sobre React 18, evitando
fricciones de compatibilidad de librerías que aún completan su soporte a React 19. Es una
base madura y ampliamente documentada para Server Components + Server Actions.

## 2. Server Actions en vez de una API REST/GraphQL separada

Toda mutación (crear/editar centro, crear/editar/anular conduce, registro rápido,
configuración) se implementa como Server Action de Next.js, no como endpoints REST
independientes. Esto evita mantener dos capas (API + cliente) para una sola aplicación,
sin sacrificar nada: las Server Actions corren en el servidor, validan con Zod otra vez
del lado servidor (nunca confían solo en el formulario) y respetan las mismas políticas
RLS que cualquier otra escritura. Coincide con el pedido explícito de "no
sobrecomplicar" con infraestructura innecesaria.

## 3. Numeración de conduces: secuencia de Postgres, no `MAX(numero)+1`

`MAX + 1` calculado en el frontend tiene una condición de carrera real: dos usuarios
registrando al mismo tiempo pueden calcular el mismo "siguiente número" antes de que
ninguno de los dos haya guardado. Se usa en su lugar una `SEQUENCE` de Postgres
(`delivery_note_seq`) expuesta por la función `next_delivery_number()`, que se apoya en
`nextval()` — atómico por diseño a nivel de motor de base de datos, sin necesidad de
locks manuales. El respaldo final ante cualquier duplicado era, en la v1, un índice único
**parcial** `(date, delivery_number) WHERE status = 'active'`. En la v2 (`0009`, ver
punto 13 más abajo) se reemplazó por un índice único **total** (sin `WHERE`), porque un
índice parcial por definición deja de cubrir las filas `cancelled` — permitiendo que un
número anulado se reutilizara, algo que el negocio no quiere (Fase 4 del pedido v2).

## 4. Registro Rápido: función RPC transaccional, todo o nada

Guardar varios conduces a la vez se implementa como una sola función de Postgres
(`create_delivery_notes_batch`) que inserta fila por fila dentro de la transacción
implícita de la función. Si cualquier fila falla (centro inexistente, cantidad inválida,
número duplicado), la función revierte automáticamente TODO lo insertado en esa llamada
y devuelve un error claro con el número de fila y el motivo. Así se evita el escenario
explícitamente pedido de evitar: "5 registros guardados y 5 fallidos sin que el usuario
lo sepa".

## 5. Snapshots históricos en cada conduce

`delivery_notes` guarda una copia de los datos del centro (código, nombre, director,
teléfono, dirección, municipio, regional) en el momento de crear el conduce, mediante un
trigger `BEFORE INSERT OR UPDATE OF school_id`. Esto se hace a nivel de base de datos (no
solo en la aplicación) para que sea imposible que un conduce histórico cambie aunque haya
un error en el código de la aplicación: la garantía vive en el motor, no en la
disciplina del desarrollador.

## 6. @react-pdf/renderer en vez de jsPDF

Se sustituyó jsPDF (sugerido originalmente) por `@react-pdf/renderer`. Motivo: los
documentos a generar (conduce individual y relación general) necesitan layout tipo
Flexbox, salto de página automático y encabezados de tabla repetidos en cada página.
`@react-pdf/renderer` ofrece esto de forma nativa componiendo componentes React
(`View`, `Text`, con `fixed` para repetir encabezados), evitando calcular coordenadas X/Y
a mano como exige jsPDF. La generación ocurre en el navegador (sin backend adicional).

## 7. Búsqueda por similitud con `pg_trgm`

El selector inteligente de centro y las búsquedas de conduces usan índices GIN con la
extensión `pg_trgm` sobre código/nombre/director, permitiendo `ILIKE '%texto%'` rápido
incluso con miles de registros, sin necesitar un motor de búsqueda externo
(Elasticsearch, Algolia, etc.) — otra forma de no sobrecomplicar la infraestructura.

## 8. Paginación y filtros dirigidos por la URL, no por estado global de cliente

Las tablas de Centros y Conduces paginan, ordenan y filtran vía parámetros de la URL
(`?page=`, `?sortBy=`, `?query=`, etc.), resueltos en Server Components que consultan
Supabase directamente. Esto evita cargar miles de registros en el navegador (requisito de
rendimiento hasta 100,000 conduces), mantiene los filtros compartibles/recargables por
URL, y no requiere una librería de manejo de estado adicional.

## 9. Sin librería de calendario para el selector de fecha

Se usa `<input type="date">` nativo en lugar de un componente de calendario tipo
shadcn/react-day-picker. Es completamente accesible, funciona igual en Windows/Chrome/Edge
y en tablet, y elimina una dependencia entera para un requisito que el navegador ya
resuelve bien.

## 10. Limitación conocida de este entorno de generación

Este proyecto se escribió en un entorno sin acceso de red a los registros de paquetes
(npm, etc.), por lo que **no fue posible ejecutar `npm install` ni `npm run build` dentro
de esa sesión** para verificar la compilación de punta a punta (se confirmó de nuevo en la
v2: `npm view next version` devuelve `403 Forbidden` contra `registry.npmjs.org`). Como
verificación alternativa se revisó cada archivo con un analizador de sintaxis (esbuild) y
se verificaron automáticamente todas las rutas de importación internas y las
exportaciones referenciadas, sin encontrar errores. Aun así, la primera vez que
ejecutes `npm install && npm run build` en un entorno con acceso a internet, revisa la
salida: si aparece algún error de tipos, repórtalo para corregirlo de inmediato.

---

# Decisiones de la versión 2 (Cierre Mensual y refuerzo de seguridad)

## 11. Bloqueo de período cerrado: un trigger `BEFORE INSERT OR UPDATE`, no solo RLS

Bloquear "no se puede escribir en un período cerrado" con políticas RLS normales
(`USING`/`WITH CHECK`) es posible para roles específicos, pero el pedido explícito de la
v2 era que **ni siquiera un administrador** pueda modificar directamente un conduce de un
mes cerrado — debe reabrir el período primero (mejor rastro de auditoría). Una política RLS
que dependa del rol no puede expresar "bloquear a todos, sin excepción" de forma natural,
porque el admin normalmente tiene una condición `OR current_role_name() = 'admin'` en casi
todas las demás políticas de escritura. En cambio, un trigger `BEFORE INSERT OR UPDATE`
(`enforce_delivery_note_period_lock`, `0007`) no consulta el rol en absoluto: revisa
únicamente si la fecha (antigua y/o nueva) del conduce cae en un período con
`monthly_closings.status = 'closed'`, y si es así, rechaza la operación para cualquiera. La
única puerta de salida es `reopen_month()`, que sí exige rol admin y un motivo. Esto deja
dos capas independientes: RLS sigue controlando *quién* puede escribir en general
(admin/digitador), y el trigger controla *cuándo* (período abierto), sin que una capa
dependa de la otra.

## 12. Mensajes de error estructurados y parseables, no dependientes del idioma del servidor

Cuando el trigger de la decisión 11 (o la validación previa del Registro Rápido) rechaza
una operación, necesita comunicar el año/mes exacto para que la aplicación arme un mensaje
en español con el nombre del mes (`"El período Agosto 2026 está cerrado..."`). En vez de
usar `to_char(fecha, 'TMMonth')` de Postgres (que depende de la configuración regional
(`lc_messages`/`lc_time`) del servidor, y podría devolver el nombre del mes en inglés según
cómo esté configurado el proyecto de Supabase), se adoptó una convención de mensaje de error
con un prefijo estructurado y parseable: `PERIOD_CLOSED|<year>|<month>|<texto>`, con el
código de error personalizado `PDCLS`. El lado de TypeScript (`lib/db-errors.ts`,
función `translateSupabaseError`) reconoce ese prefijo con una expresión regular y arma el
mensaje final usando su propia tabla `MONTH_NAMES` en español — la traducción del nombre del
mes vive en el código de la aplicación, no depende de la configuración del servidor Postgres.

## 13. Índice único total reemplaza al parcial, con migración no destructiva

Ver también el punto 3. La migración `0009` no simplemente hace `DROP` + `CREATE` del
índice: primero cuenta si ya existen combinaciones `(date, delivery_number)` duplicadas en
los datos actuales (posibles porque el índice parcial anterior sí permitía reutilizar un
número tras anular). Si encuentra conflictos, **no aplica el cambio** y deja un
`RAISE NOTICE` explicando exactamente qué revisar manualmente, conservando el índice
parcial anterior como red de seguridad. Solo si no hay conflictos crea el índice total y
lo comenta. Esto respeta la instrucción explícita de la v2 de no destruir ni corromper
datos existentes, incluso a costa de que la migración no logre su objetivo completo en un
caso extremo con datos previos inconsistentes (caso que no ocurre con los datos de ejemplo).

## 14. Funciones `SECURITY DEFINER` con resultado estructurado vs. excepción

Se usan dos patrones distintos para las funciones nuevas de la v2, deliberadamente:
- **Excepción (`RAISE EXCEPTION`)** para violaciones de permiso/seguridad "duras": un rol
  sin autorización que intenta cerrar un mes, reabrir un período, o pedir un número de
  conduce (`errcode = 42501`). Esto es correcto porque son casos que la interfaz nunca
  debería permitir intentar — si ocurren, es porque alguien está manipulando la petición.
- **Resultado JSON `{success, message, problems?}`** para validaciones de negocio
  "esperables" en el flujo normal (por ejemplo, `close_month()` cuando existen registros
  inválidos, o `reopen_month()` cuando el período ya está abierto). Estos no son errores de
  seguridad sino resultados de negocio previsibles, y el llamador (la Server Action) los
  usa directamente para mostrar la lista de `problems` en el diálogo de cierre, algo que una
  excepción simple no permite transportar con la misma naturalidad.

## 15. Corrección de RLS: reactivación de conduces anulados por `digitador`

Se encontró (auditoría previa a la v2) que la política `delivery_notes_update` original
solo validaba con `WITH CHECK` el estado *resultante* de la fila (`status = 'active'`), sin
exigir que el estado *anterior* también lo fuera. Un `digitador`, con una petición
manipulada directamente contra Supabase (sin pasar por el botón, que nunca existió en la
interfaz para ese rol), podía tomar un conduce ya anulado y cambiar su `status` de vuelta a
`'active'`. La corrección (`0008`) agrega la misma condición `status = 'active'` también al
`USING` (que Postgres evalúa contra la fila ANTES del update), de modo que un `digitador`
ni siquiera puede seleccionar como objetivo una fila que ya esté anulada — quedando la
reactivación reservada exclusivamente a admin, tal como pide la tabla de permisos del
pedido v2.

## 16. Nombres de "cerrado por"/"reabierto por": función `SECURITY DEFINER` acotada, no ampliar RLS de `profiles`

Las pantallas de Cierre Mensual e Historial de Cierres son visibles para **todos** los
roles (incluido `consulta`, que legítimamente genera reportes), y necesitan mostrar el
nombre de **otro** usuario (quien cerró/reabrió el período) — algo que la política RLS de
`profiles` (heredada de la v1: solo la fila propia, o cualquiera si el que consulta es
admin) bloquea para un `digitador`/`consulta` que mira un período cerrado por otra persona.
En vez de ampliar la política de `profiles` (que sí debe seguir restringida por razones
ajenas a este caso: no se quiere que cualquier usuario pueda leer el email o el rol de
cualquier otro), se creó `get_profile_names(uuid[])` (`0010`): una función
`SECURITY DEFINER` que expone **únicamente** `(id, full_name)`, nunca el resto de la fila.
`services/monthly-closing.service.ts` la llama una sola vez por lote de IDs distintos
(nunca una consulta por fila) para resolver ambos nombres en `getPeriodStatus` y todos los
nombres de `getClosingsHistory`.

## 17. `reports.service.ts` no se refactorizó para reusar `getMonthDateRange`

`lib/utils.ts` agrega `getMonthDateRange(year, month)` para el nuevo Cierre Mensual, con la
misma lógica de cálculo de fin de mes (`lastDayOfMonth`, vía `new Date(year, month, 0)`,
sin conversiones UTC) que ya usaba `reports.service.ts` de la v1 para su propio reporte
mensual, escrita de forma un poco distinta pero ya probada y funcionando. Se decidió
deliberadamente **no** tocar ese código v1 para forzarlo a reusar el nuevo helper: el
pedido v2 prioriza explícitamente "no romper funcionalidad existente" por encima de la
pureza DRY, y tocar un archivo que ya funciona correctamente solo para eliminar una
duplicación de unas pocas líneas de lógica de fechas introduce un riesgo de regresión que
no se justifica. La duplicación queda documentada aquí en vez de oculta.

## 18. Orden natural de números de conduce (texto), no orden lexicográfico

`delivery_number` es de tipo `TEXT` (para admitir formatos manuales no numéricos), lo cual
significa que un `ORDER BY delivery_number` de Postgres es lexicográfico: `"010"` ordena
antes que `"002"` si se comparan como texto sin normalizar. Para el detalle del Cierre
Mensual (que exige explícitamente el orden natural 001, 002, 010, 011) se agregó
`compareDeliveryNumbers`/`compareByDateThenDeliveryNumber` en `lib/utils.ts`, aplicado en
JavaScript sobre las filas ya traídas de la base de datos. La lista paginada de `/conduces`
existente de la v1 se dejó con su `.order("delivery_number")` tal cual: como los números
generados automáticamente siempre se rellenan con ceros a la izquierda a un ancho fijo
(`lpad(...,3,'0')`), el orden lexicográfico coincide con el numérico en ese caso común, y
cambiar el comportamiento de orden de una pantalla que ya funciona no era un requisito
explícito de la v2 para esa pantalla en particular.

## 19. Índices: ninguno nuevo además de los ya existentes

La v2 pide auditar el rendimiento y agregar índices razonables sobre
`delivery_notes.date`, `delivery_notes.school_id`, `delivery_notes.delivery_number`,
`delivery_notes.status` y `monthly_closings(year, month)`. Los primeros cuatro ya existían
desde `0001` (`delivery_notes_date_idx`, `delivery_notes_school_id_idx`,
`delivery_notes_status_idx`, y un índice GIN trigram sobre `delivery_number` para búsqueda
parcial). El quinto queda cubierto automáticamente por la restricción
`UNIQUE (year, month)` de `monthly_closings` (`0006`), que Postgres ya materializa como
índice único. Además, `0009` agrega un índice único total sobre
`(date, delivery_number)`, que también sirve como índice de consulta para ese par de
columnas. No se creó ningún índice adicional para evitar duplicar cobertura ya existente.

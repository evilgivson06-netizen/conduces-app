import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Combina clases de Tailwind evitando conflictos (usado por todos los componentes ui/*). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formatea un número entero con separador de miles, ej: 42580 -> "42,580". */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "0";
  return new Intl.NumberFormat("es-DO").format(value);
}

/**
 * Convierte una fecha almacenada como texto YYYY-MM-DD (formato de Postgres `date`)
 * a DD/MM/YYYY para mostrarla al usuario. Se evita `new Date()` directo porque
 * interpreta la cadena en UTC y puede desfasar el día según la zona horaria del navegador.
 */
export function formatDateDisplay(isoDate: string | null | undefined): string {
  if (!isoDate) return "-";
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

/** Convierte una fecha DD/MM/YYYY (entrada del usuario) a YYYY-MM-DD para guardar. */
export function parseDisplayDateToIso(displayDate: string): string | null {
  const match = displayDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}

/** Fecha de hoy en formato YYYY-MM-DD, respetando el día calendario local del servidor/navegador. */
export function todayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Fecha de hoy (YYYY-MM-DD) en una zona horaria específica, sin importar en
 * qué región esté desplegado el servidor. Se usa para que "hoy" en el
 * Dashboard y en Nuevo Conduce siempre coincida con el día calendario de la
 * empresa (República Dominicana), no con el del servidor (a menudo UTC).
 */
export function todayIsoInTimezone(timeZone: string): string {
  // en-CA produce directamente el formato AAAA-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

/** Primer día del mes actual (YYYY-MM-DD) en la zona horaria indicada. */
export function firstDayOfCurrentMonthInTimezone(timeZone: string): string {
  const today = todayIsoInTimezone(timeZone);
  const [year, month] = today.split("-");
  return `${year}-${month}-01`;
}

/** Formatea fecha + hora legible para bitácora/auditoría, ej: 22/08/2026 10:42 a. m. */
export function formatDateTimeDisplay(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return "-";
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("es-DO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** Normaliza texto para búsquedas: minúsculas y sin espacios extra. */
export function normalizeSearchTerm(value: string): string {
  return value.trim().toLowerCase();
}

/** Rellena un número de conduce con ceros a la izquierda hasta un mínimo de 3 dígitos. */
export function padDeliveryNumber(value: string | number, minLength = 3): string {
  const str = String(value).trim();
  if (str.length >= minLength) return str;
  return str.padStart(minLength, "0");
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Compara dos números de conduce en orden NATURAL (numérico), no
 * lexicográfico: "002" < "010" < "011", nunca "001, 010, 011, 002".
 *
 * El número se guarda como TEXT (para conservar ceros iniciales), y en
 * modo manual el usuario puede escribir cualquier longitud, así que una
 * comparación de strings simple puede fallar cuando los anchos difieren.
 * Se usa en el detalle del Cierre Mensual (Fase 8 V2) y en sus exportes.
 */
export function compareDeliveryNumbers(a: string, b: string): number {
  const parse = (value: string) => {
    const match = value.trim().match(/^0*(\d+)$/);
    return match ? Number(match[1]) : null;
  };
  const numA = parse(a);
  const numB = parse(b);
  if (numA !== null && numB !== null && numA !== numB) return numA - numB;
  return a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });
}

/** Compara dos filas por fecha (ISO, orden cronológico) y, si empatan, por número de conduce natural. */
export function compareByDateThenDeliveryNumber<T extends { date: string; delivery_number: string }>(a: T, b: T): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  return compareDeliveryNumbers(a.delivery_number, b.delivery_number);
}

/**
 * Variación porcentual entre dos totales, para la comparación con el mes
 * anterior (Fase 11 V2). Si el valor anterior es 0, no hay división válida:
 * se devuelve null en vez de Infinity/NaN, y la interfaz muestra
 * "Sin datos suficientes para calcular variación."
 */
export function computePercentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

/** División segura para promedios: nunca NaN ni Infinity si el divisor es 0 (Fase 38 V2). */
export function safeAverage(total: number, count: number): number {
  if (!count) return 0;
  return Math.round(total / count);
}

/** Último día del mes (1-31) para un año/mes dados, sin desfases de zona horaria (no usa toISOString). */
export function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Rango [dateFrom, dateTo] en formato YYYY-MM-DD para un mes calendario completo. */
export function getMonthDateRange(year: number, month: number): { dateFrom: string; dateTo: string } {
  const monthStr = String(month).padStart(2, "0");
  const dateFrom = `${year}-${monthStr}-01`;
  const dateTo = `${year}-${monthStr}-${String(lastDayOfMonth(year, month)).padStart(2, "0")}`;
  return { dateFrom, dateTo };
}

/** Año/mes del período contable inmediatamente anterior (enero -> diciembre del año previo). */
export function getPreviousPeriod(year: number, month: number): { year: number; month: number } {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/**
 * true si la fecha (YYYY-MM-DD) cae dentro de un período marcado como
 * cerrado. `closedPeriods` es un conjunto de claves "YYYY-MM" (o un array,
 * para cuando viaja como prop serializable de un Server Component a uno de
 * cliente). Función pura, sin acceso a datos, para poder usarse tanto en
 * Server Components/Actions como en componentes "use client".
 */
export function isDateInClosedPeriod(closedPeriods: Set<string> | string[], dateIso: string): boolean {
  const key = dateIso.slice(0, 7);
  return closedPeriods instanceof Set ? closedPeriods.has(key) : closedPeriods.includes(key);
}

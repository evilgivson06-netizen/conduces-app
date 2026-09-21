import { MONTH_NAMES } from "./constants";

/**
 * Traduce errores crudos de Postgres/Supabase a mensajes que un usuario
 * final puede entender (Fase 37 V2: "no mostrar mensajes Postgres crudos
 * como 'new row violates row-level security policy'").
 *
 * Todas las Server Actions que escriben en `delivery_notes` pasan el
 * `error.message` de Supabase por aquí antes de mostrarlo, en vez de cada
 * una inventar su propio `.includes(...)` (Fase 31: no duplicar lógica).
 */
export function translateSupabaseError(rawMessage: string | null | undefined, context?: { batch?: boolean }): string {
  const message = rawMessage ?? "";

  // Período cerrado: el trigger de la base de datos (0007) y el RPC de
  // Registro Rápido (0008) levantan un mensaje con este prefijo estructurado
  // para poder traducirlo aquí de forma confiable, sin depender del locale
  // del servidor de Postgres.
  const periodClosedMatch = message.match(/PERIOD_CLOSED\|(\d+)\|(\d+)\|/);
  if (periodClosedMatch) {
    const year = periodClosedMatch[1];
    const monthIndex = Number(periodClosedMatch[2]) - 1;
    const monthName = MONTH_NAMES[monthIndex] ?? periodClosedMatch[2];
    const suffix = context?.batch ? " No se guardó ningún conduce del lote." : "";
    return `⚠️ El período ${monthName} ${year} está cerrado. Un administrador debe reabrir el período antes de continuar.${suffix}`;
  }

  if (/row-level security policy/i.test(message)) {
    return "No tiene permiso para realizar esta acción.";
  }

  if (/duplicate key value|unique constraint|número de conduce duplicado/i.test(message)) {
    return message.includes("duplicado")
      ? `⚠️ ${message}`
      : "⚠️ Ya existe un conduce con ese número para esa fecha (activo o anulado). Para reutilizarlo, elimine definitivamente el conduce existente.";
  }

  if (/violates foreign key constraint|centro escolar inexistente/i.test(message)) {
    return "❌ El centro escolar seleccionado no es válido.";
  }

  if (/violates check constraint|cantidad de raciones inválida/i.test(message)) {
    return "❌ Revise los datos: alguno de los valores ingresados no es válido (por ejemplo, una cantidad menor o igual a cero).";
  }

  if (/no tiene permiso|solo un administrador|solo administradores/i.test(message)) {
    return `❌ ${message}`;
  }

  return message ? `❌ ${message}` : "❌ Ocurrió un error inesperado. Intente de nuevo.";
}

/** true si el mensaje de error corresponde específicamente a un período cerrado. */
export function isPeriodClosedError(rawMessage: string | null | undefined): boolean {
  return /PERIOD_CLOSED\|/.test(rawMessage ?? "");
}

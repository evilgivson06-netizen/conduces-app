import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type {
  BySchoolSummaryRow,
  ByDaySummaryRow,
  CloseMonthResult,
  ClosingsHistoryRow,
  DeliveryNoteWithSchool,
  MonthlyClosingSummary,
  PeriodStatus,
  PreviousMonthComparison,
} from "@/types";
import { getMonthDateRange, getPreviousPeriod, safeAverage, computePercentChange, compareByDateThenDeliveryNumber } from "@/lib/utils";

type Client = SupabaseClient<Database>;

const SELECT_WITH_SCHOOL = "*, schools ( id, code, name, active )";

interface OverviewRow {
  year: number;
  month: number;
  total_conduces: number;
  total_raciones: number;
  schools_served: number;
  days_with_deliveries: number;
}

/**
 * Trae los agregados de TODOS los meses con actividad en una sola llamada
 * (función get_monthly_closings_overview, 0006). Reutilizada por el resumen
 * de Cierre Mensual, la comparación con el mes anterior y el Historial de
 * Cierres, para no repetir la misma agregación en tres lugares (Fase 31 V2).
 */
export async function getMonthlyClosingsOverview(supabase: Client): Promise<OverviewRow[]> {
  const { data, error } = await supabase.rpc("get_monthly_closings_overview");
  if (error) {
    console.error("getMonthlyClosingsOverview error", error.message);
    return [];
  }
  return (data as unknown as OverviewRow[]) ?? [];
}

function emptyOverviewRow(year: number, month: number): OverviewRow {
  return { year, month, total_conduces: 0, total_raciones: 0, schools_served: 0, days_with_deliveries: 0 };
}

/**
 * Resuelve nombres (full_name) para un lote de IDs de usuario mediante el RPC
 * get_profile_names (0010). Existe porque la política RLS de `profiles` (0003)
 * solo deja ver la fila propia o, si el usuario es admin, cualquiera — lo cual
 * bloquea el "Cerrado por"/"Reabierto por" para un digitador/consulta que ve
 * un período cerrado por OTRO usuario. Se llama una sola vez por lote de IDs
 * (Fase 31: evitar lógica/consultas duplicadas).
 */
async function getProfileNamesMap(supabase: Client, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const uniqueIds = Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
  if (uniqueIds.length === 0) return new Map();

  const { data, error } = await supabase.rpc("get_profile_names", { p_ids: uniqueIds });
  if (error) {
    console.error("getProfileNamesMap error", error.message);
    return new Map();
  }

  const rows = (data as unknown as { id: string; full_name: string | null }[]) ?? [];
  return new Map(rows.filter((r) => r.full_name).map((r) => [r.id, r.full_name as string]));
}

/** Estado (abierto/cerrado) de un período específico, con nombres de quién cerró/reabrió. */
export async function getPeriodStatus(supabase: Client, year: number, month: number): Promise<PeriodStatus> {
  const { data, error } = await supabase
    .from("monthly_closings")
    .select("year, month, status, closed_at, closed_by, reopened_at, reopened_by, reopen_reason")
    .eq("year", year)
    .eq("month", month)
    .maybeSingle();

  if (error) {
    console.error("getPeriodStatus error", error.message);
  }

  if (!data) {
    return {
      year,
      month,
      status: "open",
      closedAt: null,
      closedByName: null,
      reopenedAt: null,
      reopenedByName: null,
      reopenReason: null,
    };
  }

  const row = data as unknown as {
    year: number;
    month: number;
    status: "open" | "closed";
    closed_at: string | null;
    closed_by: string | null;
    reopened_at: string | null;
    reopened_by: string | null;
    reopen_reason: string | null;
  };

  const names = await getProfileNamesMap(supabase, [row.closed_by, row.reopened_by]);

  return {
    year: row.year,
    month: row.month,
    status: row.status,
    closedAt: row.closed_at,
    closedByName: row.closed_by ? (names.get(row.closed_by) ?? null) : null,
    reopenedAt: row.reopened_at,
    reopenedByName: row.reopened_by ? (names.get(row.reopened_by) ?? null) : null,
    reopenReason: row.reopen_reason,
  };
}

/** Conjunto de períodos cerrados en formato "YYYY-MM", para chequeos rápidos en UI (Dashboard, tablas, formularios). */
export async function getClosedPeriodsSet(supabase: Client): Promise<Set<string>> {
  const { data, error } = await supabase.from("monthly_closings").select("year, month").eq("status", "closed");

  if (error) {
    console.error("getClosedPeriodsSet error", error.message);
    return new Set();
  }

  return new Set((data ?? []).map((row) => `${row.year}-${String(row.month).padStart(2, "0")}`));
}

/** Resumen (cards) del Cierre Mensual: totales + estado del período, todo calculado desde la base de datos. */
export async function getMonthlyClosingSummary(supabase: Client, year: number, month: number): Promise<MonthlyClosingSummary> {
  const [overview, status] = await Promise.all([getMonthlyClosingsOverview(supabase), getPeriodStatus(supabase, year, month)]);

  const row = overview.find((r) => r.year === year && r.month === month) ?? emptyOverviewRow(year, month);

  return {
    ...status,
    totalConduces: row.total_conduces,
    totalRations: row.total_raciones,
    schoolsServed: row.schools_served,
    daysWithDeliveries: row.days_with_deliveries,
    dailyAverage: safeAverage(row.total_raciones, row.days_with_deliveries),
    averagePerNote: safeAverage(row.total_raciones, row.total_conduces),
  };
}

/** Comparación con el período contable inmediatamente anterior (Fase 11 V2). */
export async function getPreviousMonthComparison(supabase: Client, year: number, month: number): Promise<PreviousMonthComparison> {
  const overview = await getMonthlyClosingsOverview(supabase);
  const previous = getPreviousPeriod(year, month);

  const currentRow = overview.find((r) => r.year === year && r.month === month) ?? emptyOverviewRow(year, month);
  const previousRow = overview.find((r) => r.year === previous.year && r.month === previous.month) ?? emptyOverviewRow(previous.year, previous.month);

  return {
    currentYear: year,
    currentMonth: month,
    previousYear: previous.year,
    previousMonth: previous.month,
    currentRations: currentRow.total_raciones,
    previousRations: previousRow.total_raciones,
    difference: currentRow.total_raciones - previousRow.total_raciones,
    percentChange: computePercentChange(currentRow.total_raciones, previousRow.total_raciones),
  };
}

/**
 * Todos los conduces del mes (activos Y anulados: Fase 24 — un anulado no
 * borra el registro, solo no cuenta en los totales), ordenados por fecha y
 * luego por número de conduce en orden NATURAL (no lexicográfico).
 */
export async function getMonthlyClosingDetailRows(supabase: Client, year: number, month: number): Promise<DeliveryNoteWithSchool[]> {
  const { dateFrom, dateTo } = getMonthDateRange(year, month);

  const { data, error } = await supabase
    .from("delivery_notes")
    .select(SELECT_WITH_SCHOOL)
    .gte("date", dateFrom)
    .lte("date", dateTo);

  if (error) {
    console.error("getMonthlyClosingDetailRows error", error.message);
    return [];
  }

  const rows = (data as unknown as DeliveryNoteWithSchool[]) ?? [];
  return [...rows].sort(compareByDateThenDeliveryNumber);
}

/** Resumen por centro escolar (solo conduces activos: Fase 24 — anulados no suman). */
export function getBySchoolSummary(detailRows: DeliveryNoteWithSchool[]): BySchoolSummaryRow[] {
  const map = new Map<string, BySchoolSummaryRow>();

  for (const row of detailRows) {
    if (row.status !== "active") continue;
    const existing = map.get(row.school_id);
    if (existing) {
      existing.deliveries += 1;
      existing.rations += row.ration_quantity;
    } else {
      map.set(row.school_id, {
        schoolId: row.school_id,
        code: row.school_code_snapshot,
        name: row.school_name_snapshot,
        deliveries: 1,
        rations: row.ration_quantity,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
}

/** Resumen por día (solo conduces activos), con centros calculados mediante DISTINCT por día. */
export function getByDaySummary(detailRows: DeliveryNoteWithSchool[]): ByDaySummaryRow[] {
  const map = new Map<string, { deliveries: number; schools: Set<string>; rations: number }>();

  for (const row of detailRows) {
    if (row.status !== "active") continue;
    const existing = map.get(row.date);
    if (existing) {
      existing.deliveries += 1;
      existing.schools.add(row.school_id);
      existing.rations += row.ration_quantity;
    } else {
      map.set(row.date, { deliveries: 1, schools: new Set([row.school_id]), rations: row.ration_quantity });
    }
  }

  return Array.from(map.entries())
    .map(([date, v]) => ({ date, deliveries: v.deliveries, schools: v.schools.size, rations: v.rations }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Historial de cierres: todos los períodos con actividad y/o con registro de cierre, del más reciente al más antiguo. */
export async function getClosingsHistory(supabase: Client): Promise<ClosingsHistoryRow[]> {
  const [overview, { data: closingsData, error }] = await Promise.all([
    getMonthlyClosingsOverview(supabase),
    supabase.from("monthly_closings").select("year, month, status, closed_at, closed_by"),
  ]);

  if (error) {
    console.error("getClosingsHistory error", error.message);
  }

  type ClosingRow = { year: number; month: number; status: "open" | "closed"; closed_at: string | null; closed_by: string | null };
  const closingRows = (closingsData as unknown as ClosingRow[]) ?? [];
  const names = await getProfileNamesMap(supabase, closingRows.map((r) => r.closed_by));

  const closings = closingRows.reduce((map, row) => {
    map.set(`${row.year}-${row.month}`, row);
    return map;
  }, new Map<string, ClosingRow>());

  const periodKeys = new Set<string>([...overview.map((r) => `${r.year}-${r.month}`), ...closings.keys()]);

  const rows: ClosingsHistoryRow[] = Array.from(periodKeys).map((key) => {
    const [yearStr, monthStr] = key.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const overviewRow = overview.find((r) => r.year === year && r.month === month) ?? emptyOverviewRow(year, month);
    const closing = closings.get(key);

    return {
      year,
      month,
      status: closing?.status ?? "open",
      totalConduces: overviewRow.total_conduces,
      totalRations: overviewRow.total_raciones,
      closedAt: closing?.closed_at ?? null,
      closedByName: closing?.closed_by ? (names.get(closing.closed_by) ?? null) : null,
    };
  });

  return rows.sort((a, b) => (b.year - a.year) || (b.month - a.month));
}

/** Cierra un período (RPC close_month, 0006): valida en el servidor y devuelve la lista de problemas si no puede cerrar. */
export async function closeMonth(supabase: Client, year: number, month: number): Promise<CloseMonthResult> {
  const { data, error } = await supabase.rpc("close_month", { p_year: year, p_month: month });
  if (error) {
    return { success: false, message: error.message };
  }
  const result = data as unknown as { success: boolean; message: string; problems?: { id: string; date: string; deliveryNumber: string; reason: string }[] };
  return { success: result.success, message: result.message, problems: result.problems };
}

/** Reabre un período cerrado (RPC reopen_month, 0006): exige motivo (>= 5 caracteres). */
export async function reopenMonth(supabase: Client, year: number, month: number, reason: string): Promise<{ success: boolean; message: string }> {
  const { data, error } = await supabase.rpc("reopen_month", { p_year: year, p_month: month, p_reason: reason });
  if (error) {
    return { success: false, message: error.message };
  }
  return data as unknown as { success: boolean; message: string };
}

export type { OverviewRow as MonthlyClosingOverviewRow };

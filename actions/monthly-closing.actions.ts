"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { permissions } from "@/lib/permissions";
import { reopenMonthSchema } from "@/lib/validators";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import { logAction } from "@/services/audit-log.service";
import * as monthlyClosingService from "@/services/monthly-closing.service";
import type {
  ActionResult,
  BySchoolSummaryRow,
  ByDaySummaryRow,
  CloseMonthResult,
  ClosingsHistoryRow,
  MonthlyClosingSummary,
  PreviousMonthComparison,
} from "@/types";
import type { DeliveryNoteWithSchool } from "@/types";

export async function getMonthlyClosingSummaryAction(year: number, month: number): Promise<MonthlyClosingSummary> {
  const supabase = await createClient();
  return monthlyClosingService.getMonthlyClosingSummary(supabase, year, month);
}

export async function getMonthlyClosingDetailAction(year: number, month: number): Promise<DeliveryNoteWithSchool[]> {
  const supabase = await createClient();
  return monthlyClosingService.getMonthlyClosingDetailRows(supabase, year, month);
}

/**
 * Detalle completo + desglose por centro y por día en una sola llamada
 * (evita traer las mismas filas dos veces desde el cliente). Todo se
 * calcula a partir del mismo conjunto de filas (Fase 31: una sola fuente
 * de verdad para el detalle del mes).
 */
export async function getMonthlyClosingBreakdownAction(
  year: number,
  month: number,
): Promise<{ detailRows: DeliveryNoteWithSchool[]; bySchool: BySchoolSummaryRow[]; byDay: ByDaySummaryRow[] }> {
  const supabase = await createClient();
  const detailRows = await monthlyClosingService.getMonthlyClosingDetailRows(supabase, year, month);
  return {
    detailRows,
    bySchool: monthlyClosingService.getBySchoolSummary(detailRows),
    byDay: monthlyClosingService.getByDaySummary(detailRows),
  };
}

export async function getPreviousMonthComparisonAction(year: number, month: number): Promise<PreviousMonthComparison> {
  const supabase = await createClient();
  return monthlyClosingService.getPreviousMonthComparison(supabase, year, month);
}

export async function getClosingsHistoryAction(): Promise<ClosingsHistoryRow[]> {
  const supabase = await createClient();
  return monthlyClosingService.getClosingsHistory(supabase);
}

export async function closeMonthAction(year: number, month: number): Promise<CloseMonthResult> {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile || !permissions.canCloseMonth(profile.role)) {
    return { success: false, message: "Solo un administrador puede cerrar un período contable." };
  }

  const result = await monthlyClosingService.closeMonth(supabase, year, month);
  if (!result.success) {
    return result;
  }

  await logAction(supabase, {
    userId: profile.id,
    action: AUDIT_ACTIONS.MONTH_CLOSED,
    entityType: "monthly_closing",
    entityId: `${year}-${String(month).padStart(2, "0")}`,
    metadata: { year, month },
  });

  revalidatePath("/reportes/cierre-mensual");
  revalidatePath("/reportes/historial-cierres");
  revalidatePath("/dashboard");
  revalidatePath("/conduces");
  return result;
}

export async function reopenMonthAction(year: number, month: number, reason: string): Promise<ActionResult> {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile || !permissions.canReopenMonth(profile.role)) {
    return { success: false, message: "Solo un administrador puede reabrir un período contable." };
  }

  const parsed = reopenMonthSchema.safeParse({ reason });
  if (!parsed.success) {
    return { success: false, message: "Revise el motivo de reapertura.", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const result = await monthlyClosingService.reopenMonth(supabase, year, month, parsed.data.reason);
  if (!result.success) {
    return { success: false, message: result.message };
  }

  await logAction(supabase, {
    userId: profile.id,
    action: AUDIT_ACTIONS.MONTH_REOPENED,
    entityType: "monthly_closing",
    entityId: `${year}-${String(month).padStart(2, "0")}`,
    metadata: { year, month, reason: parsed.data.reason },
  });

  revalidatePath("/reportes/cierre-mensual");
  revalidatePath("/reportes/historial-cierres");
  revalidatePath("/dashboard");
  revalidatePath("/conduces");
  return result;
}

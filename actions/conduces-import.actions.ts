"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { getClosedPeriodsSet } from "@/services/monthly-closing.service";
import { isDateInClosedPeriod } from "@/lib/utils";
import { conduceTransferRowSchema } from "@/lib/conduces-transfer";
import { logAction } from "@/services/audit-log.service";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import type { ActionResult } from "@/types";

export async function importConducesBatchAction(input: unknown): Promise<ActionResult<{ inserted: number; skipped: number }>> {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  if (profile?.role !== "admin" || !profile.active) {
    return { success: false, message: "Solo un administrador activo puede importar conduces." };
  }

  const parsed = z.array(conduceTransferRowSchema).min(1).max(25).safeParse(input);
  if (!parsed.success) return { success: false, message: "El lote contiene datos de conduces inválidos." };

  const notes = parsed.data;
  const [existing, closed] = await Promise.all([
    supabase.from("delivery_notes").select("date,delivery_number")
      .or(notes.map((note) => `and(date.eq.${note.date},delivery_number.eq.${note.delivery_number})`).join(",")),
    getClosedPeriodsSet(supabase),
  ]);
  if (existing.error) return { success: false, message: "No se pudieron comprobar los conduces existentes." };

  const idOf = (note: { date: string; delivery_number: string }) => `${note.date}:${note.delivery_number}`;
  const existingIds = new Set(existing.data.map(idOf));
  const missing = notes.filter((note) => !existingIds.has(idOf(note)));
  if (!missing.length) return { success: true, message: "Lote revisado.", data: { inserted: 0, skipped: notes.length } };

  const codes = Array.from(new Set(missing.map((note) => note.school_code)));
  const schools = await supabase.from("schools").select("id,code").in("code", codes);
  if (schools.error) return { success: false, message: "No se pudieron comprobar los centros del archivo." };

  const schoolIds = new Map(schools.data.map((school) => [school.code, school.id]));
  const rows = [];
  for (const { school_code, ...note } of missing) {
    const schoolId = schoolIds.get(school_code);
    if (!schoolId) {
      return { success: false, message: `El centro ${school_code} falta en esta instalación. Regístrelo antes de importar.` };
    }
    if (isDateInClosedPeriod(closed, note.date)) {
      return { success: false, message: `El período de ${note.date} está cerrado. Revise el archivo o el cierre mensual.` };
    }
    rows.push({
      ...note,
      school_id: schoolId,
      product_description: note.product_description || null,
      observations: note.observations || null,
      cancelled_at: note.cancelled_at || null,
      cancel_reason: note.cancel_reason || null,
      created_by: profile.id,
      updated_by: profile.id,
    });
  }

  // El índice único de 0009 hace que el reintento omita las filas ya guardadas,
  // incluso si otra sesión importó el mismo registro durante esta operación.
  const { data, error } = await supabase.from("delivery_notes")
    .upsert(rows, { onConflict: "date,delivery_number", ignoreDuplicates: true })
    .select("id");
  if (error) {
    console.error("Importar conduces", error.code);
    const message = error.code === "42P10"
      ? "Falta el índice único de la migración 0009. Revise la base de destino antes de importar."
      : "No se guardó este lote. Revise los centros y períodos antes de reintentar.";
    return { success: false, message };
  }

  const inserted = data.length;
  const skipped = notes.length - inserted;
  if (inserted > 0) {
    await logAction(supabase, {
      userId: profile.id, action: AUDIT_ACTIONS.DELIVERY_IMPORTED,
      entityType: "delivery_note", metadata: { inserted, skipped },
    });
    revalidatePath("/conduces");
    revalidatePath("/dashboard");
    revalidatePath("/reportes", "layout");
  }
  return { success: true, message: "Lote revisado.", data: { inserted, skipped } };
}

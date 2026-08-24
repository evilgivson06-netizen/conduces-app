"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { permissions } from "@/lib/permissions";
import { companySettingsSchema } from "@/lib/validators";
import * as companySettingsService from "@/services/company-settings.service";
import { logAction } from "@/services/audit-log.service";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import type { ActionResult, CompanySettings } from "@/types";

export async function getCompanySettingsAction(): Promise<CompanySettings> {
  const supabase = await createClient();
  return companySettingsService.getCompanySettings(supabase);
}

export async function getNextDeliveryNumberPreviewAction(): Promise<string | null> {
  const supabase = await createClient();
  return companySettingsService.getNextDeliveryNumberPreview(supabase);
}

export async function updateCompanySettingsAction(formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile || !permissions.canManageCompanySettings(profile.role)) {
    return { success: false, message: "No tiene permiso para modificar la configuración de la empresa." };
  }

  const parsed = companySettingsSchema.safeParse({
    companyName: formData.get("companyName"),
    rnc: formData.get("rnc"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    address: formData.get("address"),
    dateFormat: formData.get("dateFormat") ?? "DD/MM/YYYY",
  });

  if (!parsed.success) {
    return { success: false, message: "Revise los datos de la empresa.", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const logoUrl = formData.get("logoUrl");

  const { error } = await companySettingsService.updateCompanySettings(supabase, {
    companyName: parsed.data.companyName,
    rnc: parsed.data.rnc || null,
    phone: parsed.data.phone || null,
    email: parsed.data.email || null,
    address: parsed.data.address || null,
    dateFormat: parsed.data.dateFormat,
    ...(typeof logoUrl === "string" ? { logoUrl } : {}),
  });

  if (error) {
    return { success: false, message: "❌ No fue posible guardar la configuración." };
  }

  await logAction(supabase, { userId: profile.id, action: AUDIT_ACTIONS.COMPANY_SETTINGS_UPDATED, entityType: "company_settings" });

  revalidatePath("/configuracion");
  return { success: true, message: "✅ Configuración guardada correctamente." };
}

export async function adminSetNextDeliveryNumberAction(newStart: number): Promise<ActionResult> {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile || !permissions.canManageNumbering(profile.role)) {
    return { success: false, message: "Solo un administrador puede modificar la numeración." };
  }

  const { error } = await companySettingsService.adminSetNextDeliveryNumber(supabase, newStart);
  if (error) {
    return { success: false, message: `❌ ${error.message}` };
  }

  await logAction(supabase, { userId: profile.id, action: AUDIT_ACTIONS.NUMBERING_UPDATED, entityType: "company_settings", metadata: { newStart } });

  revalidatePath("/configuracion");
  revalidatePath("/conduces/nuevo");
  return { success: true, message: `✅ El próximo número de conduce será ${String(newStart).padStart(3, "0")}.` };
}

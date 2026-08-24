"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { permissions } from "@/lib/permissions";
import { menuSchema } from "@/lib/validators";
import * as menusService from "@/services/menus.service";
import { logAction } from "@/services/audit-log.service";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import type { ActionResult, Menu } from "@/types";

export async function getActiveMenusAction(): Promise<Menu[]> {
  const supabase = await createClient();
  return menusService.getActiveMenus(supabase);
}

export async function getAllMenusAction(): Promise<Menu[]> {
  const supabase = await createClient();
  return menusService.getAllMenus(supabase);
}

export async function createMenuAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile || !permissions.canManageMenus(profile.role)) {
    return { success: false, message: "No tiene permiso para crear menús." };
  }

  const parsed = menuSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    active: formData.get("active") !== "false",
  });

  if (!parsed.success) {
    return { success: false, message: "Revise los datos del menú.", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { data, error } = await menusService.createMenu(supabase, parsed.data);
  if (error || !data) {
    return { success: false, message: "❌ No fue posible guardar el menú." };
  }

  await logAction(supabase, { userId: profile.id, action: AUDIT_ACTIONS.MENU_CREATED, entityType: "menu", entityId: data.id, metadata: { name: data.name } });

  revalidatePath("/configuracion");
  revalidatePath("/conduces/nuevo");
  return { success: true, message: "✅ Menú guardado correctamente.", data: { id: data.id } };
}

export async function updateMenuAction(id: string, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile || !permissions.canManageMenus(profile.role)) {
    return { success: false, message: "No tiene permiso para editar menús." };
  }

  const parsed = menuSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    active: formData.get("active") !== "false",
  });

  if (!parsed.success) {
    return { success: false, message: "Revise los datos del menú.", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { error } = await menusService.updateMenu(supabase, id, parsed.data);
  if (error) {
    return { success: false, message: "❌ No fue posible actualizar el menú." };
  }

  await logAction(supabase, { userId: profile.id, action: AUDIT_ACTIONS.MENU_UPDATED, entityType: "menu", entityId: id });

  revalidatePath("/configuracion");
  revalidatePath("/conduces/nuevo");
  return { success: true, message: "✅ Menú actualizado correctamente." };
}

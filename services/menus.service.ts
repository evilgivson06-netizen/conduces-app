import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Menu } from "@/types";

type Client = SupabaseClient<Database>;

export async function getActiveMenus(supabase: Client): Promise<Menu[]> {
  const { data, error } = await supabase
    .from("menus")
    .select("*")
    .eq("active", true)
    .order("name", { ascending: true });

  if (error) {
    console.error("getActiveMenus error", error.message);
    return [];
  }

  return data ?? [];
}

export async function getAllMenus(supabase: Client): Promise<Menu[]> {
  const { data, error } = await supabase.from("menus").select("*").order("created_at", { ascending: false });

  if (error) {
    console.error("getAllMenus error", error.message);
    return [];
  }

  return data ?? [];
}

export async function createMenu(
  supabase: Client,
  values: { name: string; description: string; active: boolean },
) {
  return supabase.from("menus").insert(values).select("*").single();
}

export async function updateMenu(
  supabase: Client,
  id: string,
  values: Partial<{ name: string; description: string; active: boolean }>,
) {
  return supabase.from("menus").update(values).eq("id", id).select("*").single();
}

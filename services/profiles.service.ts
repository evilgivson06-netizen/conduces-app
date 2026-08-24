import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Profile } from "@/types";

type Client = SupabaseClient<Database>;

/** Perfil (rol incluido) del usuario autenticado actual, o null si no hay sesión. */
export async function getCurrentProfile(supabase: Client): Promise<Profile | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();

  if (error) {
    console.error("getCurrentProfile error", error.message);
    return null;
  }

  return data;
}

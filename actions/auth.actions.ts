"use server";

import { createClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validators";
import type { ActionResult } from "@/types";

export async function loginAction(formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Revise los datos ingresados.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    const message =
      error.message === "Invalid login credentials"
        ? "Correo o contraseña incorrectos."
        : "No fue posible iniciar sesión. Intente de nuevo.";
    return { success: false, message };
  }

  return { success: true, message: "Sesión iniciada correctamente." };
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
}

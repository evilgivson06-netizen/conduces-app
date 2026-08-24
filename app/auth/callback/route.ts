import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Callback estándar de Supabase Auth (confirmación de correo, restablecer
 * contraseña, magic link). No se usa en el flujo actual de login con
 * correo/contraseña, pero se deja listo para cuando se habiliten esos flujos.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";

  if (code) {
    const supabase = await createClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(`${origin}${redirectTo}`);
}

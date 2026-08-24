/**
 * Crea (o actualiza a rol admin) el primer usuario administrador del sistema.
 *
 * Uso:
 *   1. Copia .env.example a .env.local y completa las 3 variables de Supabase
 *      (incluida SUPABASE_SERVICE_ROLE_KEY, que este script sí necesita).
 *   2. npm run seed:admin -- --email=admin@tuempresa.com --password="unaClaveSegura123" --name="Administrador"
 *
 * Este script usa la Service Role Key porque crear usuarios vía Admin API
 * requiere privilegios elevados; nunca se usa esa clave dentro de la app web.
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../types/database.types";

function getArg(flag: string): string | undefined {
  const prefix = `--${flag}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found?.slice(prefix.length);
}

async function main() {
  const email = getArg("email");
  const password = getArg("password");
  const name = getArg("name") ?? email;

  if (!email || !password) {
    console.error(
      'Uso: npm run seed:admin -- --email=admin@tuempresa.com --password="claveSegura" --name="Nombre"',
    );
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en tu entorno (.env.local).",
    );
    process.exit(1);
  }

  const supabase = createClient<Database>(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existing } = await supabase.auth.admin.listUsers();
  const already = existing?.users.find((u) => u.email === email);

  let userId: string;

  if (already) {
    userId = already.id;
    console.log(`El usuario ${email} ya existía (id ${userId}). Actualizando su rol a admin...`);
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name, role: "admin" },
    });

    if (error || !data.user) {
      console.error("No fue posible crear el usuario:", error?.message);
      process.exit(1);
    }

    userId = data.user.id;
    console.log(`Usuario creado: ${email} (id ${userId})`);
  }

  // El trigger on_auth_user_created ya crea la fila en profiles; nos
  // aseguramos de que quede como admin y activo.
  const { error: upsertError } = await supabase
    .from("profiles")
    .upsert({ id: userId, email, full_name: name, role: "admin", active: true });

  if (upsertError) {
    console.error("No fue posible marcar el perfil como admin:", upsertError.message);
    process.exit(1);
  }

  console.log("Listo. Ya puedes iniciar sesión en la aplicación con ese correo y contraseña.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

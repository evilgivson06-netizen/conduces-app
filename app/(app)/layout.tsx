import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getCurrentProfile(supabase);

  return (
    <AppShell fullName={profile?.full_name ?? null} email={profile?.email ?? user.email ?? null} role={profile?.role ?? "consulta"}>
      {children}
    </AppShell>
  );
}

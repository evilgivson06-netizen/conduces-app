import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { permissions } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { SchoolForm } from "@/components/centros/school-form";

export default async function NuevoCentroPage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!permissions.canManageSchools(profile?.role)) {
    redirect("/centros");
  }

  return (
    <div>
      <PageHeader title="Nuevo Centro" description="Registra un nuevo centro escolar" />
      <SchoolForm />
    </div>
  );
}

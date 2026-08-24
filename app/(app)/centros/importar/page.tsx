import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { permissions } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { ImportSchoolsForm } from "@/components/centros/import-schools-form";

export default async function ImportarCentrosPage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!permissions.canImportSchools(profile?.role)) {
    redirect("/centros");
  }

  return (
    <div>
      <PageHeader title="Importar Centros" description="Carga masiva de centros escolares desde CSV o Excel" />
      <ImportSchoolsForm />
    </div>
  );
}

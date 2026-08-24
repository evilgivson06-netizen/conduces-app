import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { getSchoolById } from "@/services/schools.service";
import { permissions } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { SchoolForm } from "@/components/centros/school-form";

// Next.js 14.2: params/searchParams son objetos síncronos (no Promise), a
// diferencia de Next.js 15. El proyecto está fijado a "next": "^14.2.18"
// (ver package.json y docs/DECISIONES.md), así que se usa la firma síncrona.
export default async function EditarCentroPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!permissions.canManageSchools(profile?.role)) {
    redirect("/centros");
  }

  const school = await getSchoolById(supabase, id);
  if (!school) notFound();

  return (
    <div>
      <PageHeader title="Editar Centro" description={`${school.code} — ${school.name}`} />
      <SchoolForm school={school} />
    </div>
  );
}

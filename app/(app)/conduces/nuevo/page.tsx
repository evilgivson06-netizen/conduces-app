import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { permissions } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { DeliveryNoteForm } from "@/components/conduces/delivery-note-form";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { todayIsoInTimezone } from "@/lib/utils";

export default async function NuevoConducePage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!permissions.canCreateDeliveryNote(profile?.role)) {
    redirect("/conduces");
  }

  return (
    <div>
      <PageHeader title="Nuevo Conduce" description="Registra la entrega de raciones a un centro escolar" />
      <DeliveryNoteForm mode="create" initialDate={todayIsoInTimezone(BUSINESS_TIMEZONE)} />
    </div>
  );
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { permissions } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { QuickEntryTable } from "@/components/conduces/quick-entry-table";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { todayIsoInTimezone } from "@/lib/utils";

export default async function RegistroRapidoPage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!permissions.canCreateDeliveryNote(profile?.role)) {
    redirect("/conduces");
  }

  return (
    <div>
      <PageHeader
        title="Registro Rápido"
        description="Registra varios conduces del mismo día en una sola operación"
      />
      <QuickEntryTable initialDate={todayIsoInTimezone(BUSINESS_TIMEZONE)} />
    </div>
  );
}

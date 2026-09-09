import { createClient } from "@/lib/supabase/server";
import { getCompanySettings } from "@/services/company-settings.service";
import { PageHeader } from "@/components/shared/page-header";
import { PrintCompanyHeader } from "@/components/shared/print-company-header";
import { HistorialCierresClient } from "@/components/reportes/historial-cierres/historial-cierres-client";

export const dynamic = "force-dynamic";

export default async function HistorialCierresPage() {
  const supabase = await createClient();
  const company = await getCompanySettings(supabase);

  return (
    <div>
      <PrintCompanyHeader company={company} />
      <PageHeader title="Historial de Cierres" description="Todos los períodos contables, del más reciente al más antiguo" />
      <HistorialCierresClient company={company} />
    </div>
  );
}

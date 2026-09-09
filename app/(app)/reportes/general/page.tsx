import { createClient } from "@/lib/supabase/server";
import { getCompanySettings } from "@/services/company-settings.service";
import { PageHeader } from "@/components/shared/page-header";
import { PrintCompanyHeader } from "@/components/shared/print-company-header";
import { GeneralReportClient } from "@/components/reportes/general-report-client";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { firstDayOfCurrentMonthInTimezone, todayIsoInTimezone } from "@/lib/utils";

export default async function ReporteGeneralPage() {
  const supabase = await createClient();
  const company = await getCompanySettings(supabase);

  return (
    <div>
      <PrintCompanyHeader company={company} />
      <PageHeader title="Relación General de Conduces" description="Todos los conduces del periodo seleccionado" />
      <GeneralReportClient
        initialDateFrom={firstDayOfCurrentMonthInTimezone(BUSINESS_TIMEZONE)}
        initialDateTo={todayIsoInTimezone(BUSINESS_TIMEZONE)}
        company={company}
      />
    </div>
  );
}

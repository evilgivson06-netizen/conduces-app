import { createClient } from "@/lib/supabase/server";
import { getCompanySettings } from "@/services/company-settings.service";
import { PageHeader } from "@/components/shared/page-header";
import { PrintCompanyHeader } from "@/components/shared/print-company-header";
import { BySchoolReportClient } from "@/components/reportes/by-school-report-client";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { firstDayOfCurrentMonthInTimezone, todayIsoInTimezone } from "@/lib/utils";

export default async function ReportePorCentroPage() {
  const supabase = await createClient();
  const company = await getCompanySettings(supabase);

  return (
    <div>
      <PrintCompanyHeader company={company} />
      <PageHeader title="Reporte por Centro" description="Entregas y raciones de un centro escolar específico" />
      <BySchoolReportClient
        initialDateFrom={firstDayOfCurrentMonthInTimezone(BUSINESS_TIMEZONE)}
        initialDateTo={todayIsoInTimezone(BUSINESS_TIMEZONE)}
      />
    </div>
  );
}

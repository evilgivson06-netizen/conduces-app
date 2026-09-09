import { createClient } from "@/lib/supabase/server";
import { getCompanySettings } from "@/services/company-settings.service";
import { PageHeader } from "@/components/shared/page-header";
import { PrintCompanyHeader } from "@/components/shared/print-company-header";
import { MonthlyReportClient } from "@/components/reportes/monthly-report-client";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { todayIsoInTimezone } from "@/lib/utils";

export default async function ReporteMensualPage() {
  const supabase = await createClient();
  const company = await getCompanySettings(supabase);
  const today = todayIsoInTimezone(BUSINESS_TIMEZONE);
  const [year = 0, month = 0] = today.split("-").map(Number);

  return (
    <div>
      <PrintCompanyHeader company={company} />
      <PageHeader title="Resumen Mensual" description="Totales y desglose por centro para un mes específico" />
      <MonthlyReportClient initialYear={year} initialMonth={month} />
    </div>
  );
}

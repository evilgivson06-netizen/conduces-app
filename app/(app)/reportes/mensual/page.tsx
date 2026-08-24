import { PageHeader } from "@/components/shared/page-header";
import { MonthlyReportClient } from "@/components/reportes/monthly-report-client";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { todayIsoInTimezone } from "@/lib/utils";

export default function ReporteMensualPage() {
  const today = todayIsoInTimezone(BUSINESS_TIMEZONE);
  const [year = 0, month = 0] = today.split("-").map(Number);

  return (
    <div>
      <PageHeader title="Resumen Mensual" description="Totales y desglose por centro para un mes específico" />
      <MonthlyReportClient initialYear={year} initialMonth={month} />
    </div>
  );
}

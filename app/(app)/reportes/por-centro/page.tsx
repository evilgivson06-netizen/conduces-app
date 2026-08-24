import { PageHeader } from "@/components/shared/page-header";
import { BySchoolReportClient } from "@/components/reportes/by-school-report-client";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { firstDayOfCurrentMonthInTimezone, todayIsoInTimezone } from "@/lib/utils";

export default function ReportePorCentroPage() {
  return (
    <div>
      <PageHeader title="Reporte por Centro" description="Entregas y raciones de un centro escolar específico" />
      <BySchoolReportClient
        initialDateFrom={firstDayOfCurrentMonthInTimezone(BUSINESS_TIMEZONE)}
        initialDateTo={todayIsoInTimezone(BUSINESS_TIMEZONE)}
      />
    </div>
  );
}

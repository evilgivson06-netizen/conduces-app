import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { getCompanySettings } from "@/services/company-settings.service";
import { PageHeader } from "@/components/shared/page-header";
import { PrintCompanyHeader } from "@/components/shared/print-company-header";
import { CierreMensualClient } from "@/components/reportes/cierre-mensual/cierre-mensual-client";
import { PrintTrigger } from "@/components/conduces/print-trigger";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { todayIsoInTimezone } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Next.js 14.2: searchParams es un objeto síncrono (no Promise) — el
// proyecto está fijado a "next": "^14.2.18" (ver package.json).
interface PageProps {
  searchParams: { year?: string; month?: string };
}

export default async function CierreMensualPage({ searchParams }: PageProps) {
  const params = searchParams;
  const supabase = await createClient();
  const [profile, company] = await Promise.all([getCurrentProfile(supabase), getCompanySettings(supabase)]);

  const today = todayIsoInTimezone(BUSINESS_TIMEZONE);
  const [defaultYear = 0, defaultMonth = 0] = today.split("-").map(Number);
  const year = Number(params.year) || defaultYear;
  const month = Number(params.month) || defaultMonth;

  return (
    <div>
      <PrintTrigger />
      <PrintCompanyHeader company={company} />
      <PageHeader title="Cierre Mensual" description="Revisión y cierre contable del período seleccionado" />
      <CierreMensualClient
        initialYear={year}
        initialMonth={month}
        company={company}
        role={profile?.role ?? "consulta"}
        generatedByName={profile?.full_name || profile?.email || "Usuario"}
      />
    </div>
  );
}

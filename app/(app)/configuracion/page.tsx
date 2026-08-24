import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { getCompanySettings, getNextDeliveryNumberPreview } from "@/services/company-settings.service";
import { getAllMenus } from "@/services/menus.service";
import { getAuditLogs } from "@/services/audit-log.service";
import { PageHeader } from "@/components/shared/page-header";
import { ConfiguracionTabs } from "@/components/configuracion/configuracion-tabs";

export const dynamic = "force-dynamic";

export default async function ConfiguracionPage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  const isAdmin = profile?.role === "admin";

  const [companySettings, nextNumberPreview, menus, auditLogs] = await Promise.all([
    getCompanySettings(supabase),
    getNextDeliveryNumberPreview(supabase),
    getAllMenus(supabase),
    isAdmin ? getAuditLogs(supabase, { pageSize: 50 }) : Promise.resolve(null),
  ]);

  return (
    <div>
      <PageHeader title="Configuración" description="Datos de la empresa, numeración y preferencias" />
      <ConfiguracionTabs
        isAdmin={isAdmin}
        companySettings={companySettings}
        nextNumberPreview={nextNumberPreview}
        menus={menus}
        auditLogs={auditLogs?.rows ?? null}
      />
    </div>
  );
}

import { DAMLAU_LOGO_PUBLIC_PATH } from "@/lib/brand-assets";
import type { CompanySettings } from "@/types";

export function PrintCompanyHeader({ company }: { company: CompanySettings }) {
  const contact = [company.rnc ? `RNC: ${company.rnc}` : null, company.phone, company.email]
    .filter(Boolean)
    .join("  •  ");

  return (
    <div className="mb-6 hidden break-inside-avoid items-start gap-4 border-b-2 border-primary pb-4 print:flex print:[print-color-adjust:exact]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={company.logo_url || DAMLAU_LOGO_PUBLIC_PATH}
        alt={`Logo de ${company.company_name}`}
        className="h-14 w-auto max-w-72 shrink-0 object-contain"
      />
      <div className="min-w-0 pt-1">
        <p className="text-lg font-bold text-primary">{company.company_name}</p>
        {contact && <p className="text-sm text-muted-foreground">{contact}</p>}
        {company.address && <p className="text-sm text-muted-foreground">{company.address}</p>}
      </div>
    </div>
  );
}

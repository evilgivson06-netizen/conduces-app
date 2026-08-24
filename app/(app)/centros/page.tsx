import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { getSchools } from "@/services/schools.service";
import { permissions } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SchoolsFilters } from "@/components/centros/schools-filters";
import { SchoolsTable } from "@/components/centros/schools-table";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";

export const dynamic = "force-dynamic";

// Next.js 14.2: searchParams es un objeto síncrono (no Promise) — el
// proyecto está fijado a "next": "^14.2.18" (ver package.json).
interface PageProps {
  searchParams: Record<string, string | undefined>;
}

export default async function CentrosPage({ searchParams }: PageProps) {
  const params = searchParams;
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  const canManage = permissions.canManageSchools(profile?.role);

  const page = Number(params.page) || 1;
  const pageSize = Number(params.pageSize) || DEFAULT_PAGE_SIZE;
  const status = (params.status as "active" | "inactive" | "all") ?? "active";

  const { rows, count } = await getSchools(supabase, {
    query: params.query,
    status,
    page,
    pageSize,
  });

  return (
    <div>
      <PageHeader
        title="Centros Escolares"
        description="Directorio de centros que reciben raciones"
        actions={
          canManage ? (
            <>
              <Button variant="outline" asChild>
                <Link href="/centros/importar">
                  <Upload className="h-4 w-4" />
                  Importar Centros
                </Link>
              </Button>
              <Button asChild>
                <Link href="/centros/nuevo">
                  <Plus className="h-4 w-4" />
                  Nuevo Centro
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <SchoolsFilters />
          <div className="overflow-hidden rounded-md border border-border">
            <SchoolsTable schools={rows} role={profile?.role ?? "consulta"} />
            {rows.length > 0 && <PaginationControls page={page} pageSize={pageSize} count={count} />}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

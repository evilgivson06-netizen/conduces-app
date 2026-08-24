import Link from "next/link";
import { ArrowRight, FileText, Package, School as SchoolIcon, CalendarDays, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDashboardStats } from "@/services/reports.service";
import { getRecentDeliveryNotes } from "@/services/delivery-notes.service";
import { getPeriodStatus } from "@/services/monthly-closing.service";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PeriodStatusBadge } from "@/components/reportes/cierre-mensual/period-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateDisplay, formatNumber } from "@/lib/utils";
import { BUSINESS_TIMEZONE, MONTH_NAMES } from "@/lib/constants";
import { todayIsoInTimezone } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const today = todayIsoInTimezone(BUSINESS_TIMEZONE);
  const [currentYear = 0, currentMonth = 0] = today.split("-").map(Number);

  const [stats, recent, periodStatus] = await Promise.all([
    getDashboardStats(supabase),
    getRecentDeliveryNotes(supabase, 10),
    getPeriodStatus(supabase, currentYear, currentMonth),
  ]);

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Resumen general de la operación"
        actions={
          <Button asChild>
            <Link href="/conduces/nuevo">
              <Plus className="h-4 w-4" />
              Nuevo Conduce
            </Link>
          </Button>
        }
      />

      <Card className="mb-6">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <p className="text-sm text-muted-foreground">
              Estado del mes actual — {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </p>
            <PeriodStatusBadge status={periodStatus.status} />
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/reportes/cierre-mensual">
              Ver cierre mensual <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Conduces de hoy" value={formatNumber(stats.deliveriesToday)} icon={FileText} />
        <StatCard label="Raciones de hoy" value={formatNumber(stats.rationsToday)} icon={Package} accent="success" />
        <StatCard label="Centros atendidos hoy" value={formatNumber(stats.schoolsServedToday)} icon={SchoolIcon} />
        <StatCard label="Raciones del mes" value={formatNumber(stats.rationsThisMonth)} icon={CalendarDays} accent="warning" />
      </div>

      <Card className="mt-6">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Últimos conduces</CardTitle>
          <Button variant="outline" size="sm" asChild>
            <Link href="/conduces">Ver todos los conduces</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {recent.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Todavía no hay conduces registrados."
                description="Registra el primer conduce para empezar a ver actividad aquí."
                action={
                  <Button asChild>
                    <Link href="/conduces/nuevo">
                      <Plus className="h-4 w-4" />
                      Crear primer conduce
                    </Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Conduce</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Centro</TableHead>
                  <TableHead className="text-right">Raciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((note) => (
                  <TableRow key={note.id} className="cursor-pointer">
                    <TableCell>
                      <Link href={`/conduces/${note.id}`} className="block">
                        {formatDateDisplay(note.date)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/conduces/${note.id}`} className="block font-medium">
                        {note.delivery_number}
                      </Link>
                    </TableCell>
                    <TableCell>{note.school_code_snapshot}</TableCell>
                    <TableCell className="max-w-64 truncate">{note.school_name_snapshot}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(note.ration_quantity)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

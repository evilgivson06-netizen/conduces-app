"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, Printer, Lock, Unlock, History, FileText, Package, School as SchoolIcon, CalendarDays, TrendingUp, Calculator } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { DownloadExcelButton } from "@/components/shared/download-excel-button";
import { DownloadPdfButton } from "@/components/pdf/download-pdf-button";
import { ReporteMensualPdf } from "@/components/pdf/reporte-mensual-pdf";
import { PeriodStatusBadge } from "./period-status-badge";
import { CloseMonthDialog } from "./close-month-dialog";
import { ReopenMonthDialog } from "./reopen-month-dialog";
import { getMonthlyClosingSummaryAction, getMonthlyClosingBreakdownAction, getPreviousMonthComparisonAction } from "@/actions/monthly-closing.actions";
import { buildMonthlyClosingWorkbook, downloadWorkbook } from "@/lib/export-excel";
import { formatDateDisplay, formatDateTimeDisplay, formatNumber } from "@/lib/utils";
import { MONTH_NAMES } from "@/lib/constants";
import { permissions } from "@/lib/permissions";
import type { Role } from "@/lib/constants";
import type { BySchoolSummaryRow, ByDaySummaryRow, CompanySettings, DeliveryNoteWithSchool, MonthlyClosingSummary, PreviousMonthComparison } from "@/types";

function emptySummary(year: number, month: number): MonthlyClosingSummary {
  return {
    year,
    month,
    status: "open",
    closedAt: null,
    closedByName: null,
    reopenedAt: null,
    reopenedByName: null,
    reopenReason: null,
    totalConduces: 0,
    totalRations: 0,
    schoolsServed: 0,
    daysWithDeliveries: 0,
    dailyAverage: 0,
    averagePerNote: 0,
  };
}

export function CierreMensualClient({
  initialYear,
  initialMonth,
  company,
  role,
  generatedByName,
}: {
  initialYear: number;
  initialMonth: number;
  company: CompanySettings;
  role: Role;
  generatedByName: string;
}) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [summary, setSummary] = useState<MonthlyClosingSummary>(emptySummary(initialYear, initialMonth));
  const [detailRows, setDetailRows] = useState<DeliveryNoteWithSchool[]>([]);
  const [bySchool, setBySchool] = useState<BySchoolSummaryRow[]>([]);
  const [byDay, setByDay] = useState<ByDaySummaryRow[]>([]);
  const [comparison, setComparison] = useState<PreviousMonthComparison | null>(null);
  const [isPending, startTransition] = useTransition();
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);

  const monthName = MONTH_NAMES[month - 1] ?? String(month);
  const canClose = permissions.canCloseMonth(role);
  const canReopen = permissions.canReopenMonth(role);

  function load(y = year, m = month) {
    startTransition(async () => {
      const [summaryResult, breakdown, comparisonResult] = await Promise.all([
        getMonthlyClosingSummaryAction(y, m),
        getMonthlyClosingBreakdownAction(y, m),
        getPreviousMonthComparisonAction(y, m),
      ]);
      setSummary(summaryResult);
      setDetailRows(breakdown.detailRows);
      setBySchool(breakdown.bySchool);
      setByDay(breakdown.byDay);
      setComparison(comparisonResult);
    });
  }

  useEffect(() => {
    load(initialYear, initialMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleMonthChange(value: string) {
    const m = Number(value);
    setMonth(m);
    load(year, m);
  }

  function handleYearChange(value: string) {
    const y = Number(value);
    setYear(y);
    load(y, month);
  }

  function handleExportExcel() {
    const workbook = buildMonthlyClosingWorkbook({
      year,
      month,
      companyName: company.company_name,
      summary,
      detailRows,
      bySchool,
      byDay,
    });
    downloadWorkbook(workbook, `Reporte_${monthName}_${year}.xlsx`);
  }

  const years = Array.from({ length: 6 }, (_, i) => initialYear - 3 + i);
  const isEmpty = summary.totalConduces === 0 && !isPending;

  const pdfDetailRows = detailRows.map((r, i) => ({
    date: r.date,
    index: i + 1,
    deliveryNumber: r.delivery_number,
    code: r.school_code_snapshot,
    schoolName: r.school_name_snapshot,
    rationQuantity: r.ration_quantity,
    status: r.status,
  }));

  return (
    <div className="space-y-6">
      <Card className="no-print">
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Select value={String(month)} onValueChange={handleMonthChange}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((name, i) => (
                    <SelectItem key={name} value={String(i + 1)}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Select value={String(year)} onValueChange={handleYearChange}>
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            <PeriodStatusBadge status={summary.status} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/reportes/historial-cierres">
                <History className="h-4 w-4" /> Historial de Cierres
              </Link>
            </Button>
            {summary.status === "open" && canClose && (
              <Button size="sm" onClick={() => setCloseOpen(true)}>
                <Lock className="h-4 w-4" /> Cerrar Mes
              </Button>
            )}
            {summary.status === "closed" && canReopen && (
              <Button size="sm" variant="outline" onClick={() => setReopenOpen(true)}>
                <Unlock className="h-4 w-4" /> Reabrir Mes
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {summary.status === "closed" && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p className="font-medium text-destructive">
            {monthName} {year} — PERÍODO CERRADO
          </p>
          <p className="mt-1 text-muted-foreground">
            {summary.closedByName ? `Cerrado por ${summary.closedByName}` : "Cerrado"}
            {/* closed_at es TIMESTAMPTZ: se formatea con formatDateTimeDisplay (zona horaria real vía
                Date), nunca recortando los primeros 10 caracteres del ISO string — eso tomaría el día
                calendario en UTC, no en hora de RD (Fase 32 V2). */}
            {summary.closedAt ? ` el ${formatDateTimeDisplay(summary.closedAt)}` : ""}. Los conduces de este período
            están bloqueados para edición, anulación y creación retroactiva hasta que se reabra.
          </p>
        </div>
      )}

      {/* Fase 16/17 V2: el motivo de reapertura queda registrado en monthly_closings y en el
          audit_log, pero la bitácora de Auditoría no muestra el metadata JSON — se resume aquí
          para que quede visible sin tener que consultar la base de datos directamente. */}
      {summary.status === "open" && summary.reopenedAt && (
        <div className="rounded-md border border-warning/30 bg-warning/5 p-4 text-sm">
          <p className="font-medium">
            {monthName} {year} — reabierto {summary.reopenedByName ? `por ${summary.reopenedByName}` : ""}
            {summary.reopenedAt ? ` el ${formatDateTimeDisplay(summary.reopenedAt)}` : ""}
          </p>
          {summary.reopenReason && <p className="mt-1 text-muted-foreground">Motivo: {summary.reopenReason}</p>}
        </div>
      )}

      {isEmpty ? (
        <EmptyState title={`No existen conduces registrados para ${monthName} ${year}`} />
      ) : (
        <>
          <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Total Conduces" value={formatNumber(summary.totalConduces)} icon={FileText} />
            <StatCard label="Total Raciones" value={formatNumber(summary.totalRations)} icon={Package} accent="success" />
            <StatCard label="Centros Atendidos" value={formatNumber(summary.schoolsServed)} icon={SchoolIcon} />
            <StatCard label="Días con Entregas" value={formatNumber(summary.daysWithDeliveries)} icon={CalendarDays} accent="warning" />
            <StatCard label="Promedio Diario" value={formatNumber(summary.dailyAverage)} icon={TrendingUp} />
            <StatCard label="Promedio por Conduce" value={formatNumber(summary.averagePerNote)} icon={Calculator} />
          </div>

          {comparison && (
            <Card className="no-print">
              <CardContent className="p-4">
                <p className="mb-3 text-sm font-semibold">Comparación con el mes anterior</p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs uppercase text-muted-foreground">
                      {MONTH_NAMES[comparison.currentMonth - 1]} {comparison.currentYear}
                    </p>
                    <p className="text-lg font-semibold tabular-nums">{formatNumber(comparison.currentRations)} raciones</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-muted-foreground">
                      {MONTH_NAMES[comparison.previousMonth - 1]} {comparison.previousYear}
                    </p>
                    <p className="text-lg font-semibold tabular-nums">{formatNumber(comparison.previousRations)} raciones</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-muted-foreground">Diferencia</p>
                    <p className={`text-lg font-semibold tabular-nums ${comparison.difference >= 0 ? "text-success" : "text-destructive"}`}>
                      {comparison.difference >= 0 ? "+" : ""}
                      {formatNumber(comparison.difference)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-muted-foreground">Variación</p>
                    {comparison.percentChange === null ? (
                      <p className="text-sm text-muted-foreground">Sin datos suficientes para calcular variación.</p>
                    ) : (
                      <p className={`text-lg font-semibold tabular-nums ${comparison.percentChange >= 0 ? "text-success" : "text-destructive"}`}>
                        {comparison.percentChange >= 0 ? "+" : ""}
                        {comparison.percentChange.toFixed(2)}%
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-0">
              <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-semibold">Relación de Conduces del Mes</p>
                <div className="no-print flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" /> Imprimir
                  </Button>
                  <DownloadExcelButton onClick={handleExportExcel} label="Exportar Excel" />
                  <DownloadPdfButton
                    fileName={`Reporte_${monthName}_${year}.pdf`}
                    label="Generar PDF Mensual"
                    document={
                      <ReporteMensualPdf
                        company={{
                          companyName: company.company_name,
                          rnc: company.rnc,
                          phone: company.phone,
                          email: company.email,
                          address: company.address,
                          logoUrl: company.logo_url,
                        }}
                        year={year}
                        month={month}
                        summary={summary}
                        detailRows={pdfDetailRows}
                        bySchool={bySchool}
                        byDay={byDay}
                        generatedByName={generatedByName}
                        generatedAtIso={new Date().toISOString()}
                      />
                    }
                  />
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>No. Conduce</TableHead>
                    <TableHead>Código</TableHead>
                    <TableHead>Centro Escolar</TableHead>
                    <TableHead className="text-right">Raciones con postre</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detailRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{formatDateDisplay(row.date)}</TableCell>
                      <TableCell className="font-mono">{row.delivery_number}</TableCell>
                      <TableCell className="font-mono">{row.school_code_snapshot}</TableCell>
                      <TableCell className="max-w-64 truncate print:max-w-none print:whitespace-normal print:overflow-visible">{row.school_name_snapshot}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.ration_quantity)}</TableCell>
                      <TableCell>
                        {row.status === "active" ? (
                          <span className="text-sm">Activo</span>
                        ) : (
                          <span className="text-sm font-medium text-destructive">Anulado</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="border-b border-border p-4">
                <p className="font-semibold">Resumen por Centro Escolar</p>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead>Centro Escolar</TableHead>
                    <TableHead className="text-right">Conduces</TableHead>
                    <TableHead className="text-right">Total raciones con postre</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bySchool.map((row) => (
                    <TableRow key={row.schoolId}>
                      <TableCell className="font-mono">{row.code}</TableCell>
                      <TableCell className="max-w-64 truncate print:max-w-none print:whitespace-normal print:overflow-visible">{row.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.deliveries)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.rations)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="border-b border-border p-4">
                <p className="font-semibold">Resumen por Día</p>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead className="text-right">Conduces</TableHead>
                    <TableHead className="text-right">Centros</TableHead>
                    <TableHead className="text-right">Raciones con postre</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byDay.map((row) => (
                    <TableRow key={row.date}>
                      <TableCell>{formatDateDisplay(row.date)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.deliveries)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.schools)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.rations)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      <CloseMonthDialog open={closeOpen} onOpenChange={setCloseOpen} year={year} month={month} onClosed={() => load()} />
      <ReopenMonthDialog open={reopenOpen} onOpenChange={setReopenOpen} year={year} month={month} onReopened={() => load()} />
    </div>
  );
}

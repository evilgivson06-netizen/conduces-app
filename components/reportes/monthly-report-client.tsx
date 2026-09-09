"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Printer, FileText, Package, School as SchoolIcon, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { DownloadExcelButton } from "@/components/shared/download-excel-button";
import { getMonthlyReportAction } from "@/actions/reports.actions";
import { downloadWorkbook } from "@/lib/export-excel";
import * as XLSX from "xlsx";
import { formatNumber } from "@/lib/utils";
import type { MonthlyReportResult } from "@/services/reports.service";

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function MonthlyReportClient({ initialYear, initialMonth }: { initialYear: number; initialMonth: number }) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [report, setReport] = useState<MonthlyReportResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function runSearch(y = year, m = month) {
    startTransition(async () => {
      const result = await getMonthlyReportAction(y, m);
      setReport(result);
    });
  }

  useEffect(() => {
    runSearch(initialYear, initialMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleExportExcel() {
    if (!report) return;
    const headers = ["Centro", "Código", "Entregas", "Raciones"];
    const worksheet = XLSX.utils.aoa_to_sheet([headers]);
    report.bySchool.forEach((row, i) => {
      const r = i + 2;
      Object.assign(worksheet, {
        [`A${r}`]: { v: row.name, t: "s" },
        [`B${r}`]: { v: row.code, t: "s" },
        [`C${r}`]: { v: row.deliveries, t: "n" },
        [`D${r}`]: { v: row.rations, t: "n" },
      });
    });
    worksheet["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: report.bySchool.length, c: 3 } });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Resumen Mensual");
    downloadWorkbook(workbook, `Resumen_${MONTH_NAMES[month - 1]}_${year}.xlsx`);
  }

  const years = Array.from({ length: 6 }, (_, i) => initialYear - 3 + i);

  return (
    <div className="space-y-6">
      <Card className="no-print">
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1">
            <Select value={String(month)} onValueChange={(v) => { const m = Number(v); setMonth(m); runSearch(year, m); }}>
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
            <Select value={String(year)} onValueChange={(v) => { const y = Number(v); setYear(y); runSearch(y, month); }}>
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
        </CardContent>
      </Card>

      {!report || (report.totalDeliveries === 0 && !isPending) ? (
        <EmptyState title={`Sin actividad en ${MONTH_NAMES[month - 1]} ${year}`} />
      ) : (
        <>
          <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total conduces" value={formatNumber(report.totalDeliveries)} icon={FileText} />
            <StatCard label="Total raciones" value={formatNumber(report.totalRations)} icon={Package} accent="success" />
            <StatCard label="Centros atendidos" value={formatNumber(report.schoolsServed)} icon={SchoolIcon} />
            <StatCard label="Promedio diario" value={formatNumber(report.dailyAverage)} icon={TrendingUp} accent="warning" />
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-semibold">
                  {MONTH_NAMES[month - 1]} {year}
                </p>
                <div className="no-print flex gap-2">
                  <Button variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" /> Imprimir
                  </Button>
                  <DownloadExcelButton onClick={handleExportExcel} />
                </div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Centro</TableHead>
                    <TableHead>Código</TableHead>
                    <TableHead className="text-right">Entregas</TableHead>
                    <TableHead className="text-right">Raciones con postre</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.bySchool.map((row) => (
                    <TableRow key={row.schoolId}>
                      <TableCell className="max-w-64 truncate print:max-w-none print:whitespace-normal print:overflow-visible">{row.name}</TableCell>
                      <TableCell className="font-mono">{row.code}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.deliveries)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.rations)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

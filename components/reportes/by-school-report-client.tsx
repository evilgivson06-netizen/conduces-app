"use client";

import { useState, useTransition } from "react";
import { Loader2, Printer, Search, FileText, Package } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { DownloadExcelButton } from "@/components/shared/download-excel-button";
import { SchoolCombobox } from "@/components/conduces/school-combobox";
import { getReportBySchoolAction } from "@/actions/reports.actions";
import { buildDeliveryNotesWorkbook, downloadWorkbook } from "@/lib/export-excel";
import { formatDateDisplay, formatNumber } from "@/lib/utils";
import type { DeliveryNoteWithSchool, SchoolSearchResult } from "@/types";

export function BySchoolReportClient({ initialDateFrom, initialDateTo }: { initialDateFrom: string; initialDateTo: string }) {
  const [school, setSchool] = useState<SchoolSearchResult | null>(null);
  const [dateFrom, setDateFrom] = useState(initialDateFrom);
  const [dateTo, setDateTo] = useState(initialDateTo);
  const [rows, setRows] = useState<DeliveryNoteWithSchool[]>([]);
  const [totals, setTotals] = useState({ totalDeliveries: 0, totalRations: 0 });
  const [searched, setSearched] = useState(false);
  const [reportFilters, setReportFilters] = useState<{ school: SchoolSearchResult; dateFrom: string; dateTo: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function runSearch() {
    if (!school) return;
    startTransition(async () => {
      const result = await getReportBySchoolAction({ schoolId: school.id, dateFrom, dateTo });
      setRows(result.rows);
      setTotals({ totalDeliveries: result.totalDeliveries, totalRations: result.totalRations });
      setReportFilters({ school, dateFrom, dateTo });
      setSearched(true);
    });
  }

  function handleExportExcel() {
    const workbook = buildDeliveryNotesWorkbook(rows, "Reporte por Centro");
    downloadWorkbook(workbook, `Reporte_${school?.code ?? "centro"}_${dateFrom}_a_${dateTo}.xlsx`);
  }

  return (
    <div className="space-y-6">
      <Card className="no-print">
        <CardContent className="space-y-4 p-4">
          <div className="space-y-1">
            <Label className="text-xs">Centro escolar</Label>
            <SchoolCombobox value={school} onSelect={setSchool} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-xs">Desde</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Hasta</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button type="button" onClick={runSearch} disabled={isPending || !school}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Buscar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {!searched ? (
        <EmptyState title="Seleccione un centro y un rango de fechas" description="Los resultados aparecerán aquí." />
      ) : (
        <>
          <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard label="Entregas" value={formatNumber(totals.totalDeliveries)} icon={FileText} />
            <StatCard label="Raciones entregadas" value={formatNumber(totals.totalRations)} icon={Package} accent="success" />
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">
                    <span className="hidden print:inline">Código: </span>{reportFilters?.school.code} — <span className="hidden print:inline">Centro: </span>{reportFilters?.school.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Desde {formatDateDisplay(reportFilters?.dateFrom ?? dateFrom)} hasta {formatDateDisplay(reportFilters?.dateTo ?? dateTo)}
                  </p>
                </div>
                <div className="no-print flex gap-2">
                  <Button variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" /> Imprimir
                  </Button>
                  <DownloadExcelButton onClick={handleExportExcel} />
                </div>
              </div>

              {rows.length === 0 ? (
                <div className="p-6">
                  <EmptyState title="Sin entregas en este periodo" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Conduce</TableHead>
                      <TableHead className="hidden print:table-cell">Código</TableHead>
                      <TableHead className="hidden print:table-cell">Centro</TableHead>
                      <TableHead className="text-right">Raciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{formatDateDisplay(row.date)}</TableCell>
                        <TableCell className="font-mono">{row.delivery_number}</TableCell>
                        <TableCell className="hidden font-mono print:table-cell">{row.school_code_snapshot}</TableCell>
                        <TableCell className="hidden print:table-cell">{row.school_name_snapshot}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(row.ration_quantity)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <div className="hidden space-y-2 border-t border-border p-4 font-semibold print:block print:break-inside-avoid">
                <div className="flex justify-between gap-4">
                  <span>Cantidad de conduces</span>
                  <span className="tabular-nums">{formatNumber(totals.totalDeliveries)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>Cantidad de raciones</span>
                  <span className="tabular-nums">{formatNumber(totals.totalRations)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

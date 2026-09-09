"use client";

import { useEffect, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { Loader2, Printer, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { DateRangePresets } from "@/components/shared/date-range-presets";
import { DownloadExcelButton } from "@/components/shared/download-excel-button";
import { getGeneralReportAction } from "@/actions/reports.actions";
import { buildDeliveryNotesWorkbook, downloadWorkbook } from "@/lib/export-excel";
import { formatDateDisplay, formatNumber } from "@/lib/utils";
import { FileText, Package, School as SchoolIcon } from "lucide-react";
import type { CompanySettings, DeliveryNoteWithSchool, GeneralReportTotals } from "@/types";

const DownloadRelacionGeneralPdfButton = dynamic(
  () => import("@/components/pdf/relacion-general-pdf").then((module) => module.DownloadRelacionGeneralPdfButton),
  { ssr: false },
);

export function GeneralReportClient({
  initialDateFrom,
  initialDateTo,
  company,
}: {
  initialDateFrom: string;
  initialDateTo: string;
  company: CompanySettings;
}) {
  const [dateFrom, setDateFrom] = useState(initialDateFrom);
  const [dateTo, setDateTo] = useState(initialDateTo);
  const [rows, setRows] = useState<DeliveryNoteWithSchool[]>([]);
  const [totals, setTotals] = useState<GeneralReportTotals>({ totalDeliveries: 0, uniqueSchools: 0, totalRations: 0 });
  const [isPending, startTransition] = useTransition();

  function runSearch(from = dateFrom, to = dateTo) {
    startTransition(async () => {
      const result = await getGeneralReportAction({ dateFrom: from, dateTo: to });
      setRows(result.rows);
      setTotals(result.totals);
    });
  }

  useEffect(() => {
    runSearch(initialDateFrom, initialDateTo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handlePreset(range: { from: string; to: string }) {
    setDateFrom(range.from);
    setDateTo(range.to);
    runSearch(range.from, range.to);
  }

  function handleExportExcel() {
    const workbook = buildDeliveryNotesWorkbook(rows, "Relación General");
    downloadWorkbook(workbook, `Relacion_General_${dateFrom}_a_${dateTo}.xlsx`);
  }

  const pdfRows = rows.map((r) => ({
    date: r.date,
    deliveryNumber: r.delivery_number,
    code: r.school_code_snapshot,
    schoolName: r.school_name_snapshot,
    rationQuantity: r.ration_quantity,
  }));

  return (
    <div className="space-y-6">
      <Card className="no-print">
        <CardContent className="space-y-4 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-xs">Fecha desde</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Fecha hasta</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button type="button" onClick={() => runSearch()} disabled={isPending}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Buscar
              </Button>
            </div>
          </div>
          <DateRangePresets onSelect={handlePreset} />
        </CardContent>
      </Card>

      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Conduces" value={formatNumber(totals.totalDeliveries)} icon={FileText} />
        <StatCard label="Centros" value={formatNumber(totals.uniqueSchools)} icon={SchoolIcon} />
        <StatCard label="Raciones" value={formatNumber(totals.totalRations)} icon={Package} accent="success" />
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">{formatNumber(totals.uniqueSchools)} CENTROS ESCOLARES</p>
              <p className="text-sm text-muted-foreground">
                Periodo: desde el {formatDateDisplay(dateFrom)} hasta el {formatDateDisplay(dateTo)}
              </p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Imprimir
              </Button>
              <DownloadExcelButton onClick={handleExportExcel} />
              <DownloadRelacionGeneralPdfButton
                fileName={`Relacion_General_${dateFrom}_a_${dateTo}.pdf`}
                company={{
                  companyName: company.company_name,
                  rnc: company.rnc,
                  phone: company.phone,
                  email: company.email,
                  address: company.address,
                  logoUrl: company.logo_url,
                }}
                dateFrom={dateFrom}
                dateTo={dateTo}
                rows={pdfRows}
                totals={totals}
              />
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No hay conduces en el periodo seleccionado" description="Ajuste el rango de fechas e intente de nuevo." />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="no-print">No.</TableHead>
                  <TableHead>Conduce</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Centro</TableHead>
                  <TableHead className="text-right">Raciones con postre</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, i) => (
                  <TableRow key={row.id}>
                    <TableCell>{formatDateDisplay(row.date)}</TableCell>
                    <TableCell className="no-print">{String(i + 1).padStart(2, "0")}</TableCell>
                    <TableCell className="font-mono">{row.delivery_number}</TableCell>
                    <TableCell className="font-mono">{row.school_code_snapshot}</TableCell>
                    <TableCell className="max-w-64 truncate print:max-w-none print:whitespace-normal print:overflow-visible">{row.school_name_snapshot}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(row.ration_quantity)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:break-inside-avoid">
        <StatCard label="Cantidad de conduces" value={formatNumber(totals.totalDeliveries)} icon={FileText} />
        <StatCard label="Cantidad total de raciones" value={formatNumber(totals.totalRations)} icon={Package} accent="success" />
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, MoreHorizontal, Eye, Printer, FileSpreadsheet, Download } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/shared/empty-state";
import { PeriodStatusBadge } from "@/components/reportes/cierre-mensual/period-status-badge";
import { getClosingsHistoryAction, getMonthlyClosingSummaryAction, getMonthlyClosingBreakdownAction } from "@/actions/monthly-closing.actions";
import { buildMonthlyClosingWorkbook, downloadWorkbook } from "@/lib/export-excel";
import { formatDateTimeDisplay, formatNumber } from "@/lib/utils";
import { MONTH_NAMES } from "@/lib/constants";
import type { ClosingsHistoryRow, CompanySettings } from "@/types";

export function HistorialCierresClient({ company }: { company: CompanySettings }) {
  const [rows, setRows] = useState<ClosingsHistoryRow[]>([]);
  const [isPending, startTransition] = useTransition();
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  useEffect(() => {
    startTransition(async () => {
      const result = await getClosingsHistoryAction();
      setRows(result);
    });
  }, []);

  async function handleExportExcel(row: ClosingsHistoryRow) {
    const key = `${row.year}-${row.month}`;
    setExportingKey(key);
    try {
      const [summary, breakdown] = await Promise.all([
        getMonthlyClosingSummaryAction(row.year, row.month),
        getMonthlyClosingBreakdownAction(row.year, row.month),
      ]);
      const workbook = buildMonthlyClosingWorkbook({
        year: row.year,
        month: row.month,
        companyName: company.company_name,
        summary,
        detailRows: breakdown.detailRows,
        bySchool: breakdown.bySchool,
        byDay: breakdown.byDay,
      });
      downloadWorkbook(workbook, `Reporte_${MONTH_NAMES[row.month - 1]}_${row.year}.xlsx`);
    } catch (err) {
      console.error(err);
      toast.error("❌ No fue posible generar el Excel de este período.");
    } finally {
      setExportingKey(null);
    }
  }

  async function handleDownloadPdf(row: ClosingsHistoryRow) {
    const key = `${row.year}-${row.month}`;
    setExportingKey(key);
    try {
      const [summary, breakdown] = await Promise.all([
        getMonthlyClosingSummaryAction(row.year, row.month),
        getMonthlyClosingBreakdownAction(row.year, row.month),
      ]);
      const { pdf } = await import("@react-pdf/renderer");
      const { ReporteMensualPdf } = await import("@/components/pdf/reporte-mensual-pdf");
      const document = (
        <ReporteMensualPdf
          company={{
            companyName: company.company_name,
            rnc: company.rnc,
            phone: company.phone,
            email: company.email,
            address: company.address,
            logoUrl: company.logo_url,
          }}
          year={row.year}
          month={row.month}
          summary={summary}
          detailRows={breakdown.detailRows.map((r, i) => ({
            date: r.date,
            index: i + 1,
            deliveryNumber: r.delivery_number,
            code: r.school_code_snapshot,
            schoolName: r.school_name_snapshot,
            rationQuantity: r.ration_quantity,
            status: r.status,
          }))}
          bySchool={breakdown.bySchool}
          byDay={breakdown.byDay}
          generatedByName=""
          generatedAtIso={new Date().toISOString()}
        />
      );
      const blob = await pdf(document).toBlob();
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = `Reporte_${MONTH_NAMES[row.month - 1]}_${row.year}.pdf`;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      toast.error("❌ No fue posible generar el PDF de este período.");
    } finally {
      setExportingKey(null);
    }
  }

  return (
    <Card>
      <CardContent className="p-0">
        {isPending && rows.length === 0 ? (
          <div className="flex items-center justify-center p-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6">
            <EmptyState title="Todavía no hay períodos con actividad registrada." />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Período</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Conduces</TableHead>
                <TableHead className="text-right">Raciones</TableHead>
                <TableHead>Cerrado por</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const key = `${row.year}-${row.month}`;
                const isExporting = exportingKey === key;
                return (
                  <TableRow key={key}>
                    <TableCell>
                      {MONTH_NAMES[row.month - 1]} {row.year}
                    </TableCell>
                    <TableCell>
                      <PeriodStatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(row.totalConduces)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(row.totalRations)}</TableCell>
                    <TableCell>{row.closedByName ?? "-"}</TableCell>
                    {/* closed_at es TIMESTAMPTZ, no DATE: se formatea con formatDateTimeDisplay (zona
                        horaria real vía Date), nunca recortando los primeros 10 caracteres del ISO
                        string (eso tomaría el día calendario en UTC, no en hora de RD — Fase 32 V2). */}
                    <TableCell>{row.closedAt ? formatDateTimeDisplay(row.closedAt) : "-"}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label="Acciones" disabled={isExporting}>
                            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/reportes/cierre-mensual?year=${row.year}&month=${row.month}`}>
                              <Eye className="h-4 w-4" /> Ver
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/reportes/cierre-mensual?year=${row.year}&month=${row.month}&print=1`}>
                              <Printer className="h-4 w-4" /> Imprimir
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={(e) => { e.preventDefault(); handleDownloadPdf(row); }}>
                            <Download className="h-4 w-4" /> Descargar PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={(e) => { e.preventDefault(); handleExportExcel(row); }}>
                            <FileSpreadsheet className="h-4 w-4" /> Exportar Excel
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

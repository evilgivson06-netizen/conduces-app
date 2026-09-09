import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { pdfStyles } from "./pdf-styles";
import { formatDateDisplay, formatDateTimeDisplay, formatNumber } from "@/lib/utils";
import { MONTH_NAMES } from "@/lib/constants";
import type { CompanyPdfData } from "./conduce-individual-pdf";
import type { BySchoolSummaryRow, ByDaySummaryRow, MonthlyClosingSummary } from "@/types";
import { DAMLAU_LOGO_DATA_URI } from "@/lib/brand-assets";

export interface ReporteMensualPdfRow {
  date: string;
  index: number;
  deliveryNumber: string;
  code: string;
  schoolName: string;
  rationQuantity: number;
  status: "active" | "cancelled";
}

export interface ReporteMensualPdfProps {
  company: CompanyPdfData;
  year: number;
  month: number;
  summary: MonthlyClosingSummary;
  detailRows: ReporteMensualPdfRow[];
  bySchool: BySchoolSummaryRow[];
  byDay: ByDaySummaryRow[];
  generatedByName: string;
  generatedAtIso: string;
}

const DETAIL_COLS = {
  fecha: { width: "13%" },
  conduce: { width: "12%" },
  codigo: { width: "13%" },
  centro: { width: "42%" },
  cantidad: { width: "13%", textAlign: "right" as const },
  estado: { width: "7%" },
};

const SCHOOL_COLS = {
  codigo: { width: "15%" },
  centro: { width: "55%" },
  conduces: { width: "15%", textAlign: "right" as const },
  raciones: { width: "15%", textAlign: "right" as const },
};

const DAY_COLS = {
  fecha: { width: "25%" },
  conduces: { width: "25%", textAlign: "right" as const },
  centros: { width: "25%", textAlign: "right" as const },
  raciones: { width: "25%", textAlign: "right" as const },
};

function DocHeader({ company, year, month, summary }: { company: CompanyPdfData; year: number; month: number; summary: MonthlyClosingSummary }) {
  const monthName = MONTH_NAMES[month - 1] ?? String(month);
  const lastDay = new Date(year, month, 0).getDate();
  return (
    <View style={pdfStyles.reportHeader} fixed>
      <View style={pdfStyles.reportBrandRow}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={company.logoUrl || DAMLAU_LOGO_DATA_URI} style={pdfStyles.reportLogo} />
        <View style={pdfStyles.reportCompanyMetaBlock}>
          <Text style={pdfStyles.reportCompanyName}>{company.companyName}</Text>
          <Text style={pdfStyles.reportMeta}>
            {[company.rnc ? `RNC: ${company.rnc}` : null, company.phone, company.email].filter(Boolean).join("  •  ")}
          </Text>
          {company.address && <Text style={pdfStyles.reportMeta}>{company.address}</Text>}
        </View>
      </View>
      <Text style={pdfStyles.reportTitle}>RELACIÓN GENERAL DE CONDUCES — REPORTE MENSUAL</Text>
      <Text style={[pdfStyles.reportTitle, { fontSize: 11, marginTop: 2 }]}>
        {monthName.toUpperCase()} {year}
      </Text>
      <Text style={pdfStyles.reportMeta}>
        Periodo: {formatDateDisplay(`${year}-${String(month).padStart(2, "0")}-01`)} — {formatDateDisplay(`${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`)}
      </Text>
      <Text style={pdfStyles.reportMeta}>
        Centros Escolares: {formatNumber(summary.schoolsServed)} · Conduces: {formatNumber(summary.totalConduces)} · Total Raciones:{" "}
        {formatNumber(summary.totalRations)} · Días con Entregas: {formatNumber(summary.daysWithDeliveries)}
      </Text>
      {summary.status === "closed" && (
        <Text style={[pdfStyles.reportMeta, { color: "#b91c1c", fontFamily: "Helvetica-Bold", marginTop: 2 }]}>
          PERÍODO CERRADO{summary.closedAt ? ` — Cerrado el ${formatDateTimeDisplay(summary.closedAt)}` : ""}
        </Text>
      )}
    </View>
  );
}

function DocFooter({ companyName }: { companyName: string }) {
  return (
    <>
      <Text style={pdfStyles.pageNumber} fixed render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
      <Text style={pdfStyles.footer} fixed>{companyName}</Text>
    </>
  );
}

export function ReporteMensualPdf({ company, year, month, summary, detailRows, bySchool, byDay }: ReporteMensualPdfProps) {
  const monthName = MONTH_NAMES[month - 1] ?? String(month);

  return (
    <Document title={`Reporte Mensual ${monthName} ${year}`}>
      {/* --- Página(s): Relación de Conduces del mes --- */}
      <Page size="A4" style={pdfStyles.page}>
        <DocHeader company={company} year={year} month={month} summary={summary} />

        <Text style={pdfStyles.sectionTitle}>Relación de Conduces</Text>
        <View style={pdfStyles.reportTable}>
          <View style={pdfStyles.reportTableHeaderRow} fixed>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.fecha]}>Fecha</Text>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.conduce]}>Conduce</Text>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.codigo]}>Código</Text>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.centro]}>Centro</Text>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.cantidad]}>Raciones con postre</Text>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.estado]}>Estado</Text>
          </View>

          {detailRows.length === 0 && (
            <View style={pdfStyles.reportTableRow}>
              <Text style={[pdfStyles.reportTd, { width: "100%" }]}>No existen conduces registrados para este período.</Text>
            </View>
          )}

          {detailRows.map((row, i) => (
            <View style={pdfStyles.reportTableRow} key={`${row.deliveryNumber}-${row.date}-${i}`} wrap={false}>
              <Text style={[pdfStyles.reportTd, DETAIL_COLS.fecha]}>{formatDateDisplay(row.date)}</Text>
              <Text style={[pdfStyles.reportTd, DETAIL_COLS.conduce]}>{row.deliveryNumber}</Text>
              <Text style={[pdfStyles.reportTd, DETAIL_COLS.codigo]}>{row.code}</Text>
              <Text style={[pdfStyles.reportTd, DETAIL_COLS.centro]}>{row.schoolName}</Text>
              <Text style={[pdfStyles.reportTd, DETAIL_COLS.cantidad]}>{formatNumber(row.rationQuantity)}</Text>
              <Text style={[pdfStyles.reportTd, DETAIL_COLS.estado, row.status === "cancelled" ? { color: "#b91c1c" } : {}]}>
                {row.status === "active" ? "Activo" : "Anulado"}
              </Text>
            </View>
          ))}

          <View style={pdfStyles.reportTotalsRow}>
            <Text style={[pdfStyles.reportTh, { width: "80%" }]}>TOTAL ({formatNumber(summary.totalConduces)} conduces activos)</Text>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.cantidad]}>{formatNumber(summary.totalRations)}</Text>
            <Text style={[pdfStyles.reportTh, DETAIL_COLS.estado]}></Text>
          </View>
        </View>

        <DocFooter companyName={company.companyName} />
      </Page>

      {/* --- Página(s): Resumen por Centro --- */}
      <Page size="A4" style={pdfStyles.page}>
        <DocHeader company={company} year={year} month={month} summary={summary} />

        <Text style={pdfStyles.sectionTitle}>Resumen por Centro Escolar</Text>
        <View style={pdfStyles.reportTable}>
          <View style={pdfStyles.reportTableHeaderRow} fixed>
            <Text style={[pdfStyles.reportTh, SCHOOL_COLS.codigo]}>Código</Text>
            <Text style={[pdfStyles.reportTh, SCHOOL_COLS.centro]}>Centro Escolar</Text>
            <Text style={[pdfStyles.reportTh, SCHOOL_COLS.conduces]}>Conduces</Text>
            <Text style={[pdfStyles.reportTh, SCHOOL_COLS.raciones]}>Raciones con postre</Text>
          </View>

          {bySchool.length === 0 && (
            <View style={pdfStyles.reportTableRow}>
              <Text style={[pdfStyles.reportTd, { width: "100%" }]}>No existen conduces registrados para este período.</Text>
            </View>
          )}

          {bySchool.map((row) => (
            <View style={pdfStyles.reportTableRow} key={row.schoolId} wrap={false}>
              <Text style={[pdfStyles.reportTd, SCHOOL_COLS.codigo]}>{row.code}</Text>
              <Text style={[pdfStyles.reportTd, SCHOOL_COLS.centro]}>{row.name}</Text>
              <Text style={[pdfStyles.reportTd, SCHOOL_COLS.conduces]}>{formatNumber(row.deliveries)}</Text>
              <Text style={[pdfStyles.reportTd, SCHOOL_COLS.raciones]}>{formatNumber(row.rations)}</Text>
            </View>
          ))}
        </View>

        <DocFooter companyName={company.companyName} />
      </Page>

      {/* --- Página(s): Resumen Diario --- */}
      <Page size="A4" style={pdfStyles.page}>
        <DocHeader company={company} year={year} month={month} summary={summary} />

        <Text style={pdfStyles.sectionTitle}>Resumen Diario</Text>
        <View style={pdfStyles.reportTable}>
          <View style={pdfStyles.reportTableHeaderRow} fixed>
            <Text style={[pdfStyles.reportTh, DAY_COLS.fecha]}>Fecha</Text>
            <Text style={[pdfStyles.reportTh, DAY_COLS.conduces]}>Conduces</Text>
            <Text style={[pdfStyles.reportTh, DAY_COLS.centros]}>Centros</Text>
            <Text style={[pdfStyles.reportTh, DAY_COLS.raciones]}>Raciones con postre</Text>
          </View>

          {byDay.length === 0 && (
            <View style={pdfStyles.reportTableRow}>
              <Text style={[pdfStyles.reportTd, { width: "100%" }]}>No existen conduces registrados para este período.</Text>
            </View>
          )}

          {byDay.map((row) => (
            <View style={pdfStyles.reportTableRow} key={row.date} wrap={false}>
              <Text style={[pdfStyles.reportTd, DAY_COLS.fecha]}>{formatDateDisplay(row.date)}</Text>
              <Text style={[pdfStyles.reportTd, DAY_COLS.conduces]}>{formatNumber(row.deliveries)}</Text>
              <Text style={[pdfStyles.reportTd, DAY_COLS.centros]}>{formatNumber(row.schools)}</Text>
              <Text style={[pdfStyles.reportTd, DAY_COLS.raciones]}>{formatNumber(row.rations)}</Text>
            </View>
          ))}
        </View>

        <DocFooter companyName={company.companyName} />
      </Page>
    </Document>
  );
}

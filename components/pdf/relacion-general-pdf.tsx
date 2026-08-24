import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { pdfStyles } from "./pdf-styles";
import { formatDateDisplay, formatNumber } from "@/lib/utils";
import type { CompanyPdfData } from "./conduce-individual-pdf";
import { DAMLAU_LOGO_DATA_URI } from "@/lib/brand-assets";

export interface RelacionGeneralPdfRow {
  date: string;
  index: number;
  deliveryNumber: string;
  code: string;
  schoolName: string;
  rationQuantity: number;
}

export interface RelacionGeneralPdfProps {
  company: CompanyPdfData;
  dateFrom: string;
  dateTo: string;
  rows: RelacionGeneralPdfRow[];
  totals: { totalDeliveries: number; uniqueSchools: number; totalRations: number };
  title?: string;
}

const COLS = {
  fecha: { width: "13%" },
  no: { width: "7%" },
  conduce: { width: "13%" },
  codigo: { width: "13%" },
  centro: { width: "38%" },
  cantidad: { width: "16%", textAlign: "right" as const },
};

export function RelacionGeneralPdf({ company, dateFrom, dateTo, rows, totals, title = "RELACIÓN DE CONDUCES GENERAL" }: RelacionGeneralPdfProps) {
  return (
    <Document title={title}>
      <Page size="A4" style={pdfStyles.page}>
        <View style={pdfStyles.reportHeader} fixed>
          <View style={pdfStyles.reportBrandRow}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={DAMLAU_LOGO_DATA_URI} style={pdfStyles.reportLogo} />
            <View style={pdfStyles.reportCompanyMetaBlock}>
              <Text style={pdfStyles.reportMeta}>
                {[company.rnc ? `RNC: ${company.rnc}` : null, company.phone, company.email].filter(Boolean).join("  •  ")}
              </Text>
              {company.address && <Text style={pdfStyles.reportMeta}>{company.address}</Text>}
            </View>
          </View>
          <Text style={pdfStyles.reportTitle}>{title}</Text>
          <Text style={pdfStyles.reportMeta}>
            {formatNumber(totals.uniqueSchools)} CENTROS ESCOLARES · Periodo: desde el {formatDateDisplay(dateFrom)} hasta el{" "}
            {formatDateDisplay(dateTo)}
          </Text>
        </View>

        <View style={pdfStyles.totalsSummaryRow}>
          <View style={pdfStyles.totalsSummaryBox}>
            <Text style={pdfStyles.totalsSummaryValue}>{formatNumber(totals.totalDeliveries)}</Text>
            <Text style={pdfStyles.totalsSummaryLabel}>Conduces</Text>
          </View>
          <View style={pdfStyles.totalsSummaryBox}>
            <Text style={pdfStyles.totalsSummaryValue}>{formatNumber(totals.uniqueSchools)}</Text>
            <Text style={pdfStyles.totalsSummaryLabel}>Centros</Text>
          </View>
          <View style={pdfStyles.totalsSummaryBox}>
            <Text style={pdfStyles.totalsSummaryValue}>{formatNumber(totals.totalRations)}</Text>
            <Text style={pdfStyles.totalsSummaryLabel}>Raciones</Text>
          </View>
        </View>

        <View style={pdfStyles.reportTable}>
          <View style={pdfStyles.reportTableHeaderRow} fixed>
            <Text style={[pdfStyles.reportTh, COLS.fecha]}>Fecha</Text>
            <Text style={[pdfStyles.reportTh, COLS.no]}>No.</Text>
            <Text style={[pdfStyles.reportTh, COLS.conduce]}>Conduce</Text>
            <Text style={[pdfStyles.reportTh, COLS.codigo]}>Código</Text>
            <Text style={[pdfStyles.reportTh, COLS.centro]}>Centro</Text>
            <Text style={[pdfStyles.reportTh, COLS.cantidad]}>Cant. raciones</Text>
          </View>

          {rows.map((row, i) => (
            <View style={pdfStyles.reportTableRow} key={`${row.deliveryNumber}-${row.date}-${i}`} wrap={false}>
              <Text style={[pdfStyles.reportTd, COLS.fecha]}>{formatDateDisplay(row.date)}</Text>
              <Text style={[pdfStyles.reportTd, COLS.no]}>{String(row.index).padStart(2, "0")}</Text>
              <Text style={[pdfStyles.reportTd, COLS.conduce]}>{row.deliveryNumber}</Text>
              <Text style={[pdfStyles.reportTd, COLS.codigo]}>{row.code}</Text>
              <Text style={[pdfStyles.reportTd, COLS.centro]}>{row.schoolName}</Text>
              <Text style={[pdfStyles.reportTd, COLS.cantidad]}>{formatNumber(row.rationQuantity)}</Text>
            </View>
          ))}

          <View style={pdfStyles.reportTotalsRow}>
            <Text style={[pdfStyles.reportTh, { width: "84%" }]}>TOTAL ({formatNumber(totals.totalDeliveries)} conduces / {formatNumber(totals.uniqueSchools)} centros)</Text>
            <Text style={[pdfStyles.reportTh, COLS.cantidad]}>{formatNumber(totals.totalRations)}</Text>
          </View>
        </View>

        <Text
          style={pdfStyles.pageNumber}
          fixed
          render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
        />
        <Text style={pdfStyles.footer} fixed>{company.companyName}</Text>
      </Page>
    </Document>
  );
}

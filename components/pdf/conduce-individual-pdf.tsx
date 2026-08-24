import { Document, Page, Text, View, Image } from "@react-pdf/renderer";
import { pdfStyles } from "./pdf-styles";
import { formatDateDisplay, formatNumber } from "@/lib/utils";
import { DAMLAU_LOGO_DATA_URI } from "@/lib/brand-assets";

export interface ConduceIndividualPdfData {
  deliveryNumber: string;
  date: string;
  schoolName: string;
  schoolCode: string;
  director: string | null;
  phone: string | null;
  address: string | null;
  municipality: string | null;
  regionalDistrict: string | null;
  serviceType: string;
  productDescription: string | null;
  rationQuantity: number;
  observations: string | null;
  status: "active" | "cancelled";
}

export interface CompanyPdfData {
  companyName: string;
  rnc: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  logoUrl: string | null;
}

export function ConduceIndividualPdf({ note, company }: { note: ConduceIndividualPdfData; company: CompanyPdfData }) {
  return (
    <Document title={`Conduce ${note.deliveryNumber}`}>
      <Page size="A4" style={pdfStyles.page}>
        <View style={pdfStyles.headerRow}>
          <View style={pdfStyles.companyBlock}>
            {/* Logo oficial de DAMLAU integrado en el proyecto para que siempre salga al imprimir/PDF. */}
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={DAMLAU_LOGO_DATA_URI} style={pdfStyles.brandLogo} />
            <View style={pdfStyles.companyMetaBlock}>
              <Text style={pdfStyles.companyMeta}>
                {[company.rnc ? `RNC: ${company.rnc}` : null, company.phone, company.email].filter(Boolean).join("  •  ")}
              </Text>
              {company.address && <Text style={pdfStyles.companyMeta}>{company.address}</Text>}
            </View>
          </View>
          <View style={pdfStyles.docTitleBlock}>
            <Text style={pdfStyles.docTitle}>CONDUCE No. {note.deliveryNumber}</Text>
            <Text style={pdfStyles.docSubtitle}>Fecha: {formatDateDisplay(note.date)}</Text>
            {note.status === "cancelled" && <Text style={[pdfStyles.docSubtitle, { color: "#b91c1c" }]}>ANULADO</Text>}
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Centro escolar</Text>
        <View style={pdfStyles.infoGrid}>
          <View style={pdfStyles.infoCell}>
            <Text style={pdfStyles.infoLabel}>Centro</Text>
            <Text style={pdfStyles.infoValue}>{note.schoolName}</Text>
          </View>
          <View style={pdfStyles.infoCell}>
            <Text style={pdfStyles.infoLabel}>Código</Text>
            <Text style={pdfStyles.infoValue}>{note.schoolCode}</Text>
          </View>
          <View style={pdfStyles.infoCell}>
            <Text style={pdfStyles.infoLabel}>Director</Text>
            <Text style={pdfStyles.infoValue}>{note.director || "-"}</Text>
          </View>
          <View style={pdfStyles.infoCell}>
            <Text style={pdfStyles.infoLabel}>Teléfono</Text>
            <Text style={pdfStyles.infoValue}>{note.phone || "-"}</Text>
          </View>
          <View style={pdfStyles.infoCell}>
            <Text style={pdfStyles.infoLabel}>Dirección</Text>
            <Text style={pdfStyles.infoValue}>{note.address || "-"}</Text>
          </View>
          <View style={pdfStyles.infoCell}>
            <Text style={pdfStyles.infoLabel}>Provincia o Municipio</Text>
            <Text style={pdfStyles.infoValue}>{note.municipality || "-"}</Text>
          </View>
          <View style={pdfStyles.infoCell}>
            <Text style={pdfStyles.infoLabel}>Regional/Distrito</Text>
            <Text style={pdfStyles.infoValue}>{note.regionalDistrict || "-"}</Text>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Detalle</Text>
        <View style={pdfStyles.table}>
          <View style={pdfStyles.tableHeaderRow}>
            <Text style={[pdfStyles.th, pdfStyles.colType]}>Tipo</Text>
            <Text style={[pdfStyles.th, pdfStyles.colDescription]}>Descripción del producto</Text>
            <Text style={[pdfStyles.th, pdfStyles.colQuantity]}>Cantidad</Text>
          </View>
          <View style={pdfStyles.tableRowLast}>
            <Text style={[pdfStyles.td, pdfStyles.colType]}>{note.serviceType}</Text>
            <Text style={[pdfStyles.td, pdfStyles.colDescription]}>{note.productDescription || "-"}</Text>
            <Text style={[pdfStyles.td, pdfStyles.colQuantity]}>{formatNumber(note.rationQuantity)}</Text>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Observaciones</Text>
        <View style={pdfStyles.observationsBox}>
          <Text>{note.observations || "-"}</Text>
        </View>

        <Text style={pdfStyles.sectionTitle}>Firmas y sellos</Text>
        <View style={pdfStyles.approvalRow}>
          <View style={pdfStyles.approvalPanel}>
            <Text style={pdfStyles.approvalTitle}>SUPLIDOR</Text>
            <View style={pdfStyles.approvalSignatureLine}>
              <Text style={pdfStyles.approvalLineLabel}>Firma</Text>
            </View>
            <View style={pdfStyles.stampBoxLarge}>
              <Text style={pdfStyles.stampLabel}>SELLO DEL SUPLIDOR</Text>
            </View>
          </View>

          <View style={pdfStyles.approvalPanel}>
            <Text style={pdfStyles.approvalTitle}>CENTRO ESCOLAR</Text>
            <View style={pdfStyles.approvalSignatureLine}>
              <Text style={pdfStyles.approvalLineLabel}>Nombre</Text>
            </View>
            <View style={pdfStyles.centerDateTimeRow}>
              <View style={pdfStyles.centerDateTimeField}>
                <Text style={pdfStyles.approvalLineLabel}>Fecha</Text>
              </View>
              <View style={pdfStyles.centerDateTimeField}>
                <Text style={pdfStyles.approvalLineLabel}>Hora</Text>
              </View>
            </View>
            <View style={pdfStyles.stampBoxLarge}>
              <Text style={pdfStyles.stampLabel}>SELLO DEL CENTRO</Text>
            </View>
          </View>
        </View>

        <Text style={pdfStyles.footer} fixed>{company.companyName}</Text>
      </Page>
    </Document>
  );
}

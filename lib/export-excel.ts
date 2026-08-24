import * as XLSX from "xlsx";
import { formatDateDisplay } from "./utils";
import { MONTH_NAMES } from "./constants";
import type { BySchoolSummaryRow, ByDaySummaryRow, DeliveryNoteWithSchool, MonthlyClosingSummary } from "@/types";

/**
 * Fuerza que una celda se exporte como TEXTO (tipo 's') aunque el valor
 * parezca numérico. Así los códigos y números de conduce conservan sus
 * ceros iniciales al abrir el archivo en Excel.
 */
function textCell(value: string) {
  return { v: value, t: "s" as const };
}

function numberCell(value: number) {
  return { v: value, t: "n" as const };
}

function autoFitColumns(rows: Record<string, unknown>[], headers: string[]) {
  return headers.map((header) => {
    const maxContentLength = rows.reduce((max, row) => {
      const value = row[header];
      const length = value == null ? 0 : String(value).length;
      return Math.max(max, length);
    }, header.length);
    return { wch: Math.min(Math.max(maxContentLength + 2, 10), 45) };
  });
}

export interface DeliveryNotesExportRow {
  fecha: string;
  conduce: string;
  codigo: string;
  centro: string;
  raciones: number;
  tipoServicio: string;
  estado: string;
}

function compareDeliveryNumbersAscending(a: DeliveryNoteWithSchool, b: DeliveryNoteWithSchool) {
  const aNumber = Number.parseInt(a.delivery_number, 10);
  const bNumber = Number.parseInt(b.delivery_number, 10);

  if (Number.isFinite(aNumber) && Number.isFinite(bNumber) && aNumber !== bNumber) {
    return aNumber - bNumber;
  }

  return a.delivery_number.localeCompare(b.delivery_number, "es", { numeric: true });
}

export function buildDeliveryNotesWorkbook(notes: DeliveryNoteWithSchool[], sheetName = "Conduces"): XLSX.WorkBook {
  const headers = ["Fecha", "No. Conduce", "Código", "Centro", "Raciones", "Tipo de servicio", "Estado"];

  // El Excel se entrega en el orden natural de la numeración: 001, 002, 003...
  // No mutamos el arreglo recibido porque también alimenta las tablas de pantalla.
  const orderedNotes = [...notes].sort(compareDeliveryNumbersAscending);
  const worksheet = XLSX.utils.aoa_to_sheet([headers]);

  orderedNotes.forEach((note, index) => {
    const rowIndex = index + 1; // fila 0 = encabezado
    const cells: Record<string, ReturnType<typeof textCell> | ReturnType<typeof numberCell>> = {
      [`A${rowIndex + 1}`]: textCell(formatDateDisplay(note.date)),
      [`B${rowIndex + 1}`]: textCell(note.delivery_number),
      [`C${rowIndex + 1}`]: textCell(note.school_code_snapshot),
      [`D${rowIndex + 1}`]: textCell(note.school_name_snapshot),
      [`E${rowIndex + 1}`]: numberCell(note.ration_quantity),
      [`F${rowIndex + 1}`]: textCell(note.service_type),
      [`G${rowIndex + 1}`]: textCell(note.status === "active" ? "Activo" : "Anulado"),
    };
    Object.assign(worksheet, cells);
  });

  const totalRations = orderedNotes.reduce((sum, n) => sum + n.ration_quantity, 0);
  const totalRow = orderedNotes.length + 2;
  Object.assign(worksheet, {
    [`D${totalRow}`]: textCell("TOTAL"),
    [`E${totalRow}`]: numberCell(totalRations),
  });

  worksheet["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: totalRow - 1, c: headers.length - 1 } });
  worksheet["!cols"] = autoFitColumns(
    orderedNotes.map((n) => ({
      Fecha: formatDateDisplay(n.date),
      "No. Conduce": n.delivery_number,
      Código: n.school_code_snapshot,
      Centro: n.school_name_snapshot,
      Raciones: n.ration_quantity,
      "Tipo de servicio": n.service_type,
      Estado: n.status,
    })),
    headers,
  );

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  return workbook;
}

export interface SchoolExportRow {
  code: string;
  name: string;
  director: string | null;
  phone: string | null;
  municipality: string | null;
  defaultRations: number | null;
  active: boolean;
}

export function buildSchoolsWorkbook(schools: SchoolExportRow[]): XLSX.WorkBook {
  const headers = ["Código", "Centro", "Director", "Teléfono", "Municipio", "Raciones habituales", "Estado"];
  const worksheet = XLSX.utils.aoa_to_sheet([headers]);

  schools.forEach((school, index) => {
    const rowIndex = index + 2;
    Object.assign(worksheet, {
      [`A${rowIndex}`]: textCell(school.code),
      [`B${rowIndex}`]: textCell(school.name),
      [`C${rowIndex}`]: textCell(school.director ?? ""),
      [`D${rowIndex}`]: textCell(school.phone ?? ""),
      [`E${rowIndex}`]: textCell(school.municipality ?? ""),
      [`F${rowIndex}`]: school.defaultRations != null ? numberCell(school.defaultRations) : textCell(""),
      [`G${rowIndex}`]: textCell(school.active ? "Activo" : "Inactivo"),
    });
  });

  worksheet["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: schools.length, c: headers.length - 1 },
  });
  worksheet["!cols"] = autoFitColumns(
    schools.map((s) => ({
      Código: s.code,
      Centro: s.name,
      Director: s.director ?? "",
      Teléfono: s.phone ?? "",
      Municipio: s.municipality ?? "",
      "Raciones habituales": s.defaultRations ?? "",
      Estado: s.active ? "Activo" : "Inactivo",
    })),
    headers,
  );

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Centros");
  return workbook;
}

/** Descarga el workbook como archivo .xlsx en el navegador. */
export function downloadWorkbook(workbook: XLSX.WorkBook, fileName: string) {
  XLSX.writeFile(workbook, fileName, { bookType: "xlsx" });
}

/**
 * Excel del Cierre Mensual (Fase 21 V2): 4 hojas — Resumen, Conduces, Por
 * Centro, Por Día. Códigos y números de conduce siempre como texto (celdas
 * `t: 's'`) para conservar ceros iniciales.
 */
export function buildMonthlyClosingWorkbook(input: {
  year: number;
  month: number;
  companyName: string;
  summary: MonthlyClosingSummary;
  detailRows: DeliveryNoteWithSchool[];
  bySchool: BySchoolSummaryRow[];
  byDay: ByDaySummaryRow[];
}): XLSX.WorkBook {
  const { year, month, companyName, summary, detailRows, bySchool, byDay } = input;
  const monthName = MONTH_NAMES[month - 1] ?? String(month);
  const workbook = XLSX.utils.book_new();

  // --- Hoja: Resumen ---
  const resumenHeaders = ["Campo", "Valor"];
  const resumenSheet = XLSX.utils.aoa_to_sheet([resumenHeaders]);
  const resumenRows: [string, string | number][] = [
    ["Empresa", companyName],
    ["Mes", monthName],
    ["Año", year],
    ["Estado", summary.status === "closed" ? "CERRADO" : "ABIERTO"],
    ["Total conduces", summary.totalConduces],
    ["Total raciones", summary.totalRations],
    ["Centros atendidos", summary.schoolsServed],
    ["Días con entregas", summary.daysWithDeliveries],
    ["Promedio diario", summary.dailyAverage],
    ["Promedio por conduce", summary.averagePerNote],
  ];
  resumenRows.forEach(([label, value], i) => {
    const r = i + 2;
    Object.assign(resumenSheet, {
      [`A${r}`]: textCell(label),
      [`B${r}`]: typeof value === "number" ? numberCell(value) : textCell(String(value)),
    });
  });
  resumenSheet["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: resumenRows.length, c: 1 } });
  resumenSheet["!cols"] = [{ wch: 22 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(workbook, resumenSheet, "Resumen");

  // --- Hoja: Conduces (detalle completo del mes) ---
  const conducesHeaders = ["Fecha", "Conduce", "Código", "Centro", "Raciones", "Estado"];
  const conducesSheet = XLSX.utils.aoa_to_sheet([conducesHeaders]);
  const orderedDetailRows = [...detailRows].sort(compareDeliveryNumbersAscending);
  orderedDetailRows.forEach((row, i) => {
    const r = i + 2;
    Object.assign(conducesSheet, {
      [`A${r}`]: textCell(formatDateDisplay(row.date)),
      [`B${r}`]: textCell(row.delivery_number),
      [`C${r}`]: textCell(row.school_code_snapshot),
      [`D${r}`]: textCell(row.school_name_snapshot),
      [`E${r}`]: numberCell(row.ration_quantity),
      [`F${r}`]: textCell(row.status === "active" ? "Activo" : "Anulado"),
    });
  });
  conducesSheet["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(orderedDetailRows.length, 0) + 1, c: conducesHeaders.length - 1 } });
  conducesSheet["!cols"] = autoFitColumns(
    orderedDetailRows.map((r) => ({
      Fecha: formatDateDisplay(r.date),
      Conduce: r.delivery_number,
      Código: r.school_code_snapshot,
      Centro: r.school_name_snapshot,
      Raciones: r.ration_quantity,
      Estado: r.status,
    })),
    conducesHeaders,
  );
  XLSX.utils.book_append_sheet(workbook, conducesSheet, "Conduces");

  // --- Hoja: Por Centro ---
  const porCentroHeaders = ["Código", "Centro", "Conduces", "Raciones"];
  const porCentroSheet = XLSX.utils.aoa_to_sheet([porCentroHeaders]);
  bySchool.forEach((row, i) => {
    const r = i + 2;
    Object.assign(porCentroSheet, {
      [`A${r}`]: textCell(row.code),
      [`B${r}`]: textCell(row.name),
      [`C${r}`]: numberCell(row.deliveries),
      [`D${r}`]: numberCell(row.rations),
    });
  });
  porCentroSheet["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(bySchool.length, 0) + 1, c: porCentroHeaders.length - 1 } });
  porCentroSheet["!cols"] = autoFitColumns(
    bySchool.map((r) => ({ Código: r.code, Centro: r.name, Conduces: r.deliveries, Raciones: r.rations })),
    porCentroHeaders,
  );
  XLSX.utils.book_append_sheet(workbook, porCentroSheet, "Por Centro");

  // --- Hoja: Por Día ---
  const porDiaHeaders = ["Fecha", "Conduces", "Centros", "Raciones"];
  const porDiaSheet = XLSX.utils.aoa_to_sheet([porDiaHeaders]);
  byDay.forEach((row, i) => {
    const r = i + 2;
    Object.assign(porDiaSheet, {
      [`A${r}`]: textCell(formatDateDisplay(row.date)),
      [`B${r}`]: numberCell(row.deliveries),
      [`C${r}`]: numberCell(row.schools),
      [`D${r}`]: numberCell(row.rations),
    });
  });
  porDiaSheet["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(byDay.length, 0) + 1, c: porDiaHeaders.length - 1 } });
  porDiaSheet["!cols"] = autoFitColumns(
    byDay.map((r) => ({ Fecha: formatDateDisplay(r.date), Conduces: r.deliveries, Centros: r.schools, Raciones: r.rations })),
    porDiaHeaders,
  );
  XLSX.utils.book_append_sheet(workbook, porDiaSheet, "Por Día");

  return workbook;
}

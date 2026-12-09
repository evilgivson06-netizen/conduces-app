import * as XLSX from "xlsx";
import { z } from "zod";
import type { DeliveryNote } from "@/types";
import { schoolCodeSchema } from "./validators";

const SHEET = "Conduces";
const HEADERS = [
  "Fecha", "No. Conduce", "Código", "Centro", "Raciones", "Tipo de servicio",
  "Descripción", "Observaciones", "Estado", "Fecha de anulación", "Motivo de anulación",
];

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
});

export const conduceTransferRowSchema = z.object({
  date: isoDate,
  delivery_number: z.string().regex(/^[A-Za-z0-9-]{1,20}$/),
  school_code: schoolCodeSchema,
  ration_quantity: z.number().int().min(1).max(2147483647),
  service_type: z.string().min(1).max(200),
  product_description: z.string().max(3000),
  observations: z.string().max(2000),
  status: z.enum(["active", "cancelled"]),
  cancelled_at: z.string().datetime({ offset: true }).or(z.literal("")),
  cancel_reason: z.string().max(2000),
}).refine((row) => row.status === "cancelled" || (!row.cancelled_at && !row.cancel_reason));

export type ConduceTransferRow = z.infer<typeof conduceTransferRowSchema>;
export type ConduceExportRow = Pick<DeliveryNote,
  "date" | "delivery_number" | "school_code_snapshot" | "school_name_snapshot" |
  "ration_quantity" | "service_type" | "product_description" | "observations" |
  "status" | "cancelled_at" | "cancel_reason">;

export function buildConducesTransferWorkbook(notes: ConduceExportRow[]) {
  const rows = [...notes].sort((a, b) => a.date.localeCompare(b.date)
    || a.delivery_number.localeCompare(b.delivery_number, "es", { numeric: true }));
  const sheet = XLSX.utils.aoa_to_sheet([HEADERS, ...rows.map((row) => [
    row.date, row.delivery_number, row.school_code_snapshot, row.school_name_snapshot,
    row.ration_quantity, row.service_type, row.product_description ?? "", row.observations ?? "",
    row.status === "active" ? "Activo" : "Anulado",
    row.cancelled_at ?? "", row.cancel_reason ?? "",
  ])]);
  sheet["!cols"] = [13, 15, 12, 36, 12, 43, 38, 36, 12, 27, 36].map((wch) => ({ wch }));
  sheet["!autofilter"] = { ref: sheet["!ref"]! };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, SHEET);
  return workbook;
}

export function parseConducesTransferWorkbook(buffer: ArrayBuffer) {
  const workbook = XLSX.read(buffer, { type: "array", bookVBA: true });
  const sheet = workbook.Sheets[SHEET];
  if (!sheet || workbook.vbaraw) throw new Error("Seleccione el archivo .xlsx de «Exportar todos a Excel».");

  const [headers, ...body] = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1, raw: true, blankrows: true,
  });
  if (!HEADERS.every((header, index) => headers?.[index] === header)) {
    throw new Error("Los encabezados no coinciden con la exportación completa de Conduces.");
  }

  const seen = new Set<string>();
  const result: ConduceTransferRow[] = [];
  for (const [index, row] of body.entries()) {
    if (row.every((value) => value == null || value === "")) continue;
    const [date, delivery_number, school_code, , ration_quantity, service_type, description,
      observations, status, cancelled, reason] = row;
    const parsed = conduceTransferRowSchema.safeParse({
      date, delivery_number, school_code, ration_quantity, service_type,
      product_description: description ?? "",
      observations: observations ?? "",
      status: status === "Activo" ? "active" : status === "Anulado" ? "cancelled" : undefined,
      cancelled_at: cancelled ?? "",
      cancel_reason: reason ?? "",
    });
    if (!parsed.success) {
      throw new Error(`Fila ${index + 2}: revise la fecha, los números como texto, el estado y los demás campos.`);
    }
    const key = `${parsed.data.date}:${parsed.data.delivery_number}`;
    if (seen.has(key)) throw new Error(`Fila ${index + 2}: este número de conduce se repite para la misma fecha.`);
    seen.add(key);
    result.push(parsed.data);
  }
  if (result.length === 0) throw new Error("El archivo no contiene conduces para importar.");
  return result;
}

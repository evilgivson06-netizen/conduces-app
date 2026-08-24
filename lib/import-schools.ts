import * as XLSX from "xlsx";
import type { ImportPreviewRow } from "@/actions/schools.actions";

/** Quita acentos y pasa a minúsculas para comparar encabezados sin importar tildes/mayúsculas. */
function normalizeHeader(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}

const HEADER_MAP: Record<string, keyof Omit<ImportPreviewRow, "rowNumber">> = {
  codigo: "code",
  "codigo del centro": "code",
  centro: "name",
  "nombre del centro": "name",
  nombre: "name",
  director: "director",
  telefono: "phone",
  direccion: "address",
  provincia: "province",
  municipio: "municipality",
  "regional/distrito": "regionalDistrict",
  regional: "regionalDistrict",
  distrito: "regionalDistrict",
  raciones: "defaultRations",
  "cantidad habitual": "defaultRations",
  "cantidad de raciones": "defaultRations",
};

export interface ParseResult {
  rows: ImportPreviewRow[];
  unmappedHeaders: string[];
}

/** Lee un archivo CSV o XLSX (en el navegador) y devuelve filas normalizadas para la vista previa. */
export async function parseSchoolsFile(file: File): Promise<ParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  // Bajo "noUncheckedIndexedAccess" (tsconfig strict), tanto SheetNames[0]
  // como Sheets[...] pueden ser undefined en el tipo — un archivo vacío o
  // corrupto sin ninguna hoja es un caso real, no solo teórico.
  if (!firstSheetName) {
    return { rows: [], unmappedHeaders: [] };
  }
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) {
    return { rows: [], unmappedHeaders: [] };
  }
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });

  const unmappedHeaders = new Set<string>();

  const rows: ImportPreviewRow[] = raw.map((record, index) => {
    const row: ImportPreviewRow = {
      rowNumber: index + 2, // +1 por encabezado, +1 porque el arreglo es base 0
      code: "",
      name: "",
      director: "",
      phone: "",
      address: "",
      province: "",
      municipality: "",
      regionalDistrict: "",
      defaultRations: "",
    };

    for (const [header, value] of Object.entries(record)) {
      const normalized = normalizeHeader(header);
      const field = HEADER_MAP[normalized];
      if (!field) {
        if (normalized) unmappedHeaders.add(header);
        continue;
      }
      row[field] = String(value ?? "").trim();
    }

    // El código puede venir como número en Excel (perdiendo ceros iniciales);
    // si detectamos eso no hay forma de recuperar el cero perdido, así que se
    // avisa igualmente vía validación si el resultado queda vacío.
    return row;
  });

  return { rows, unmappedHeaders: Array.from(unmappedHeaders) };
}

/** Códigos que se repiten dentro del propio archivo (antes de comparar contra la base de datos). */
export function findDuplicateCodesInFile(rows: ImportPreviewRow[]): Set<string> {
  const seen = new Map<string, number>();
  const duplicates = new Set<string>();

  for (const row of rows) {
    const code = row.code.trim();
    if (!code) continue;
    const count = (seen.get(code) ?? 0) + 1;
    seen.set(code, count);
    if (count > 1) duplicates.add(code);
  }

  return duplicates;
}

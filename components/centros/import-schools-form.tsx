"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Upload, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { parseSchoolsFile, findDuplicateCodesInFile } from "@/lib/import-schools";
import { importSchoolsAction, type ImportPreviewRow } from "@/actions/schools.actions";

export function ImportSchoolsForm() {
  const router = useRouter();
  const [rows, setRows] = useState<ImportPreviewRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ inserted: number; skipped: { rowNumber: number; code: string; reason: string }[] } | null>(null);

  const duplicateCodes = findDuplicateCodesInFile(rows);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult(null);
    setFileName(file.name);
    setIsParsing(true);
    try {
      const parsed = await parseSchoolsFile(file);
      setRows(parsed.rows);
      if (parsed.unmappedHeaders.length > 0) {
        toast.warning(`Columnas no reconocidas y omitidas: ${parsed.unmappedHeaders.join(", ")}`);
      }
    } catch {
      toast.error("No fue posible leer el archivo. Verifique que sea un CSV o XLSX válido.");
      setRows([]);
    } finally {
      setIsParsing(false);
    }
  }

  function handleImport() {
    const validRows = rows.filter((r) => r.code.trim() && r.name.trim() && !duplicateCodes.has(r.code.trim()));

    if (validRows.length === 0) {
      toast.error("No hay filas válidas para importar (revise códigos duplicados o campos vacíos).");
      return;
    }

    startTransition(async () => {
      const res = await importSchoolsAction(validRows);
      if (!res.success || !res.data) {
        toast.error(res.message);
        return;
      }
      setResult(res.data);
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Seleccionar archivo</CardTitle>
          <CardDescription>Formatos aceptados: CSV o Excel (.xlsx). Columnas esperadas: Código, Centro, Director, Teléfono, Dirección, Provincia, Municipio, Regional/Distrito, Raciones.</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-10 text-center hover:bg-accent/50">
            <Upload className="h-6 w-6 text-muted-foreground" />
            <span className="text-sm font-medium">{fileName ?? "Haga clic para seleccionar un archivo"}</span>
            <span className="text-xs text-muted-foreground">.csv, .xlsx</span>
            <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileChange} />
          </label>
        </CardContent>
      </Card>

      {isParsing && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Leyendo archivo...
        </p>
      )}

      {rows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>2. Vista previa ({rows.length} filas)</CardTitle>
            {duplicateCodes.size > 0 && (
              <CardDescription className="flex items-center gap-1.5 text-warning">
                <AlertTriangle className="h-4 w-4" />
                {duplicateCodes.size} código(s) duplicados dentro del archivo: se omitirán al importar.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-96 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Código</TableHead>
                    <TableHead>Centro</TableHead>
                    <TableHead>Director</TableHead>
                    <TableHead>Municipio</TableHead>
                    <TableHead className="text-right">Raciones</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const isDuplicate = duplicateCodes.has(row.code.trim());
                    const isInvalid = !row.code.trim() || !row.name.trim();
                    return (
                      <TableRow key={row.rowNumber}>
                        <TableCell className="text-muted-foreground">{row.rowNumber}</TableCell>
                        <TableCell className="font-mono">{row.code || "—"}</TableCell>
                        <TableCell>{row.name || "—"}</TableCell>
                        <TableCell>{row.director || "-"}</TableCell>
                        <TableCell>{row.municipality || "-"}</TableCell>
                        <TableCell className="text-right">{row.defaultRations || "-"}</TableCell>
                        <TableCell>
                          {isDuplicate ? (
                            <Badge variant="warning">Duplicado en archivo</Badge>
                          ) : isInvalid ? (
                            <Badge variant="destructive">Faltan datos</Badge>
                          ) : (
                            <Badge variant="success">Listo</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {rows.length > 0 && (
        <div className="flex justify-end">
          <Button onClick={handleImport} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Importar centros
          </Button>
        </div>
      )}

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-success" />
              Resultado de la importación
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">
              <strong>{result.inserted}</strong> centros importados correctamente.
            </p>
            {result.skipped.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium text-muted-foreground">{result.skipped.length} omitidos:</p>
                <ul className="max-h-48 space-y-1 overflow-auto text-sm">
                  {result.skipped.map((s) => (
                    <li key={s.rowNumber} className="text-muted-foreground">
                      Fila {s.rowNumber} ({s.code || "sin código"}): {s.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

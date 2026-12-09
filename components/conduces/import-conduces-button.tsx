"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { importConducesBatchAction } from "@/actions/conduces-import.actions";
import type { ConduceTransferRow } from "@/lib/conduces-transfer";

export function ImportConducesButton() {
  const router = useRouter();
  const busy = useRef(false);
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [rows, setRows] = useState<ConduceTransferRow[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  async function readFile(file: File | undefined) {
    if (!file || busy.current) return;
    busy.current = true;
    setWorking(true);
    setRows([]);
    setComplete(false);
    setError("");
    setMessage("");
    try {
      if (!/\.xlsx$/i.test(file.name) || file.size > 20 * 1024 * 1024) {
        throw new Error("Seleccione un archivo .xlsx de hasta 20 MB.");
      }
      const { parseConducesTransferWorkbook } = await import("@/lib/conduces-transfer");
      const parsed = parseConducesTransferWorkbook(await file.arrayBuffer());
      setRows(parsed);
      const cancelled = parsed.filter((row) => row.status === "cancelled").length;
      setMessage(`${parsed.length} conduces listos para importar · ${parsed.length - cancelled} activos · ${cancelled} anulados.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  async function saveFile() {
    if (busy.current || !rows.length || complete) return;
    busy.current = true;
    setWorking(true);
    setError("");
    let inserted = 0;
    let skipped = 0;
    let processed = 0;
    const summary = () => `${processed} de ${rows.length} revisados · ${inserted} importados · ${skipped} ya existentes.`;
    try {
      setMessage("Importando conduces…");
      for (let offset = 0; offset < rows.length; offset += 25) {
        const batch = rows.slice(offset, offset + 25);
        const result = await importConducesBatchAction(batch);
        if (!result.success || !result.data) throw new Error(result.message);
        inserted += result.data.inserted;
        skipped += result.data.skipped;
        processed += batch.length;
        setMessage(summary());
      }
      setComplete(true);
    } catch (e) {
      setMessage(summary());
      setError(`La importación se detuvo. ${e instanceof Error ? e.message : "Vuelva a intentarlo."} Puede volver a usar el mismo archivo.`);
    } finally {
      busy.current = false;
      setWorking(false);
      router.refresh();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (busy.current) return;
      setOpen(next);
      if (!next) {
        setRows([]);
        setMessage("");
        setError("");
        setComplete(false);
      }
    }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline"><Upload className="h-4 w-4" /> Importar Excel</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Importar conduces desde Excel</DialogTitle>
          <DialogDescription>
            Seleccione el archivo de «Exportar todos a Excel». Los centros deben estar registrados por su código.
            Los conduces existentes se conservan y los períodos cerrados bloquean la importación.
          </DialogDescription>
        </DialogHeader>
        <label className="grid gap-2 text-sm font-medium">
          Archivo de conduces
          <input type="file" accept=".xlsx" disabled={working} onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            void readFile(file);
          }} />
        </label>
        {message && <p role="status" className="text-sm">{message}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          {complete
            ? <Button type="button" onClick={() => { setOpen(false); setRows([]); setMessage(""); setComplete(false); }}>Cerrar</Button>
            : <Button type="button" disabled={working || !rows.length} onClick={() => void saveFile()}>
              {working ? "Procesando…" : "Confirmar importación"}
            </Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

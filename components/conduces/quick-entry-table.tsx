"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Loader2, Save, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getSchoolByCodeAction } from "@/actions/schools.actions";
import { createDeliveryNotesBatchAction, checkPeriodClosedAction } from "@/actions/delivery-notes.actions";
import { getNextDeliveryNumberPreviewAction } from "@/actions/company-settings.actions";
import { SERVICE_TYPES, DEFAULT_SERVICE_TYPE } from "@/lib/constants";
import { padDeliveryNumber } from "@/lib/utils";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import type { QuickEntryRow } from "@/types";

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random());
}

function suggestNextNumber(current: string): string {
  const digitsOnly = current.match(/^0*(\d+)$/);
  if (!digitsOnly) return "";
  const next = Number(digitsOnly[1]) + 1;
  return padDeliveryNumber(next, current.length);
}

function emptyRow(deliveryNumber = ""): QuickEntryRow {
  return { clientId: newId(), deliveryNumber, code: "", schoolId: null, schoolName: "", rationQuantity: "" };
}

export function QuickEntryTable({ initialDate }: { initialDate: string }) {
  const router = useRouter();
  const [date, setDate] = useState(initialDate);
  const [serviceType, setServiceType] = useState<(typeof SERVICE_TYPES)[number]>(DEFAULT_SERVICE_TYPE);
  const [productDescription, setProductDescription] = useState("");
  const [rows, setRows] = useState<QuickEntryRow[]>([emptyRow()]);
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const [periodClosed, setPeriodClosed] = useState(false);

  const hasUnsavedData = rows.some((r) => r.code.trim() || r.rationQuantity.trim()) || productDescription.trim().length > 0;
  useUnsavedChangesWarning(hasUnsavedData && !isPending);

  useEffect(() => {
    getNextDeliveryNumberPreviewAction().then((preview) => {
      if (preview) {
        setRows((prev) => {
          const first = prev[0];
          return prev.length === 1 && first && !first.deliveryNumber ? [{ ...first, deliveryNumber: preview }] : prev;
        });
      }
    });
  }, []);

  // Fase 28 V2: avisar de inmediato si la fecha elegida cae en un período
  // cerrado, antes de que el usuario llene toda la tabla. La validación
  // real (atómica) vive en el RPC create_delivery_notes_batch (0008).
  useEffect(() => {
    if (!date) {
      setPeriodClosed(false);
      return;
    }
    let cancelled = false;
    checkPeriodClosedAction(date).then((closed) => {
      if (!cancelled) setPeriodClosed(closed);
    });
    return () => {
      cancelled = true;
    };
  }, [date]);

  function addRow() {
    const lastNumber = rows[rows.length - 1]?.deliveryNumber ?? "";
    setRows((prev) => [...prev, emptyRow(suggestNextNumber(lastNumber))]);
  }

  function removeRow(clientId: string) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.clientId !== clientId) : prev));
  }

  function updateRow(clientId: string, patch: Partial<QuickEntryRow>) {
    setRows((prev) => prev.map((r) => (r.clientId === clientId ? { ...r, ...patch } : r)));
  }

  async function handleCodeChange(clientId: string, code: string) {
    updateRow(clientId, { code, schoolId: null, schoolName: code ? "Buscando..." : "", error: undefined });
    if (!code.trim()) {
      updateRow(clientId, { schoolName: "" });
      return;
    }
    const school = await getSchoolByCodeAction(code.trim());
    setRows((prev) =>
      prev.map((r) => {
        if (r.clientId !== clientId || r.code !== code) return r;
        if (!school) {
          return { ...r, schoolId: null, schoolName: "", error: "Código no encontrado" };
        }
        return {
          ...r,
          schoolId: school.id,
          schoolName: school.name,
          rationQuantity: r.rationQuantity || (school.default_rations ? String(school.default_rations) : ""),
          error: undefined,
        };
      }),
    );
  }

  // Duplicados dentro de la propia tabla (mismo número repetido).
  const numberCounts = rows.reduce<Record<string, number>>((acc, r) => {
    const key = r.deliveryNumber.trim();
    if (key) acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  function validateRows(): { valid: boolean; message?: string } {
    if (!date) return { valid: false, message: "Seleccione una fecha." };
    if (periodClosed) return { valid: false, message: "El período de esta fecha está cerrado. Reabra el período antes de continuar." };
    for (const row of rows) {
      if (!row.deliveryNumber.trim()) return { valid: false, message: "Todas las filas requieren un número de conduce." };
      if ((numberCounts[row.deliveryNumber.trim()] ?? 0) > 1) {
        return { valid: false, message: `El número de conduce ${row.deliveryNumber} está repetido en la tabla.` };
      }
      if (!row.schoolId) return { valid: false, message: `Verifique el código ${row.code || "(vacío)"}: no se encontró el centro.` };
      const qty = Number(row.rationQuantity);
      if (!Number.isInteger(qty) || qty <= 0) return { valid: false, message: "Todas las filas requieren una cantidad de raciones válida (entero mayor que cero)." };
    }
    return { valid: true };
  }

  function handleSaveAll() {
    const validation = validateRows();
    if (!validation.valid) {
      toast.error(validation.message!);
      return;
    }

    startTransition(async () => {
      const res = await createDeliveryNotesBatchAction({
        date,
        serviceType,
        productDescription,
        rows: rows.map((r) => ({
          deliveryNumber: r.deliveryNumber,
          code: r.code,
          schoolId: r.schoolId!,
          rationQuantity: r.rationQuantity,
        })),
      });

      if (!res.success) {
        toast.error(res.message);
        setResult(res.message);
        return;
      }

      toast.success(res.message);
      setResult(res.message);
      setRows([emptyRow()]);
      getNextDeliveryNumberPreviewAction().then((preview) => {
        if (preview) setRows([{ ...emptyRow(preview) }]);
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Datos generales</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="quick-date">Fecha *</Label>
            <Input id="quick-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {periodClosed && (
              <p className="flex items-center gap-1.5 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5" />
                El período de esta fecha está cerrado.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Tipo de servicio *</Label>
            <Select value={serviceType} onValueChange={(v) => setServiceType(v as (typeof SERVICE_TYPES)[number])}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SERVICE_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="quick-description">Descripción del producto (aplica a todas las filas)</Label>
            <Textarea id="quick-description" rows={2} value={productDescription} onChange={(e) => setProductDescription(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Conduces ({rows.length})</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus className="h-4 w-4" /> Agregar fila
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Conduce</TableHead>
                <TableHead className="w-28">Código</TableHead>
                <TableHead>Centro</TableHead>
                <TableHead className="w-32 text-right">Raciones</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const isDuplicate = row.deliveryNumber.trim() && (numberCounts[row.deliveryNumber.trim()] ?? 0) > 1;
                return (
                  <TableRow key={row.clientId}>
                    <TableCell>
                      <Input
                        className="font-mono"
                        value={row.deliveryNumber}
                        onChange={(e) => updateRow(row.clientId, { deliveryNumber: e.target.value })}
                      />
                      {isDuplicate && <p className="mt-1 text-xs text-destructive">Duplicado</p>}
                    </TableCell>
                    <TableCell>
                      <Input
                        className="font-mono"
                        placeholder="04540"
                        value={row.code}
                        onChange={(e) => handleCodeChange(row.clientId, e.target.value)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-sm">
                        {row.schoolId && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
                        {row.error && <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />}
                        <span className={row.error ? "text-destructive" : ""}>
                          {row.schoolName || row.error || "—"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={1}
                        className="text-right"
                        value={row.rationQuantity}
                        onChange={(e) => updateRow(row.clientId, { rationQuantity: e.target.value })}
                      />
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => removeRow(row.clientId)} disabled={rows.length === 1} aria-label="Eliminar fila">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {result && (
        <p className="rounded-md border border-border bg-muted/30 px-4 py-3 text-sm">{result}</p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={addRow}>
          <Plus className="h-4 w-4" /> Agregar fila
        </Button>
        <Button type="button" onClick={handleSaveAll} disabled={isPending || periodClosed}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Guardar todos
        </Button>
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { adminSetNextDeliveryNumberAction } from "@/actions/company-settings.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function NumberingForm({ currentPreview, readOnly }: { currentPreview: string | null; readOnly: boolean }) {
  const [value, setValue] = useState(currentPreview ?? "");
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      toast.error("Ingrese un número entero mayor o igual a 1.");
      return;
    }
    startTransition(async () => {
      const result = await adminSetNextDeliveryNumberAction(parsed);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Numeración</CardTitle>
        <CardDescription>Próximo número de conduce que se asignará automáticamente en modo Automático.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="next-number">Próximo número</Label>
            <Input
              id="next-number"
              className="w-32 font-mono"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
              disabled={readOnly}
              placeholder="001"
            />
          </div>
          {!readOnly && (
            <Button onClick={handleSave} disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Cambiar este valor afecta a todos los usuarios inmediatamente. Úselo solo si necesita corregir la secuencia.
        </p>
      </CardContent>
    </Card>
  );
}

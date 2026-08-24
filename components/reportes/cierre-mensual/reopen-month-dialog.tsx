"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reopenMonthAction } from "@/actions/monthly-closing.actions";
import { MONTH_NAMES } from "@/lib/constants";

interface ReopenMonthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number;
  month: number;
  onReopened?: () => void;
}

export function ReopenMonthDialog({ open, onOpenChange, year, month, onReopened }: ReopenMonthDialogProps) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();
  const monthName = MONTH_NAMES[month - 1] ?? String(month);
  const tooShort = reason.trim().length > 0 && reason.trim().length < 5;

  function handleConfirm() {
    if (reason.trim().length < 5) {
      toast.error("Ingrese un motivo de al menos 5 caracteres.");
      return;
    }
    startTransition(async () => {
      const result = await reopenMonthAction(year, month, reason);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setReason("");
      onOpenChange(false);
      onReopened?.();
      router.refresh();
    });
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    if (!next) setReason("");
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reabrir mes</DialogTitle>
          <DialogDescription>
            {monthName} {year} está cerrado. Indique el motivo de la reapertura: quedará registrado en la auditoría junto con
            su usuario y la fecha/hora.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="reopen-reason">Motivo de reapertura *</Label>
          <Textarea
            id="reopen-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej. Corrección del conduce 00452 por diferencia en cantidad."
          />
          {tooShort && <p className="text-xs text-destructive">El motivo debe tener al menos 5 caracteres.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isPending}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={isPending || reason.trim().length < 5}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Reabrir período
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

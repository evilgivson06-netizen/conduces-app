"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { closeMonthAction } from "@/actions/monthly-closing.actions";
import { MONTH_NAMES } from "@/lib/constants";
import { formatDateDisplay } from "@/lib/utils";
import type { ClosingProblemRow } from "@/types";

interface CloseMonthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number;
  month: number;
  onClosed?: () => void;
}

export function CloseMonthDialog({ open, onOpenChange, year, month, onClosed }: CloseMonthDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [problems, setProblems] = useState<ClosingProblemRow[] | null>(null);
  const monthName = MONTH_NAMES[month - 1] ?? String(month);

  function handleConfirm() {
    startTransition(async () => {
      const result = await closeMonthAction(year, month);
      if (!result.success) {
        toast.error(result.message);
        setProblems(result.problems ?? null);
        return;
      }
      toast.success(result.message);
      setProblems(null);
      onOpenChange(false);
      onClosed?.();
      router.refresh();
    });
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    if (!next) setProblems(null);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cerrar período</DialogTitle>
          <DialogDescription>
            Está a punto de cerrar{" "}
            <strong>
              {monthName.toUpperCase()} {year}
            </strong>
            . Después del cierre, los conduces correspondientes a este período quedarán bloqueados para edición, anulación y
            creación retroactiva. ¿Desea continuar?
          </DialogDescription>
        </DialogHeader>

        {problems && problems.length > 0 && (
          <div className="max-h-52 space-y-2 overflow-y-auto rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-medium text-destructive">
              <AlertTriangle className="h-4 w-4" /> No es posible cerrar el período: revise estos registros
            </p>
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {problems.map((p) => (
                <li key={p.id}>
                  Conduce {p.deliveryNumber} ({formatDateDisplay(p.date)}): {p.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isPending}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Cerrar período
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

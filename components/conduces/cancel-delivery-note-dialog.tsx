"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cancelDeliveryNoteAction } from "@/actions/delivery-notes.actions";

interface CancelDeliveryNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deliveryNoteId: string;
  deliveryNumber: string;
  onCancelled?: () => void;
}

export function CancelDeliveryNoteDialog({ open, onOpenChange, deliveryNoteId, deliveryNumber, onCancelled }: CancelDeliveryNoteDialogProps) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await cancelDeliveryNoteAction(deliveryNoteId, reason);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      onOpenChange(false);
      setReason("");
      onCancelled?.();
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Está seguro de que desea anular este conduce?</DialogTitle>
          <DialogDescription>
            Conduce No. {deliveryNumber}. Esta acción no puede deshacerse desde la aplicación. El conduce quedará
            marcado como anulado mas no se elimina, para conservar la trazabilidad contable.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="cancel-reason">Motivo (opcional)</Label>
          <Textarea id="cancel-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Error en la cantidad registrada" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Anular conduce
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

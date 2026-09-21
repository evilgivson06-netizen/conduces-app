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
import { deleteDeliveryNoteAction } from "@/actions/delivery-notes.actions";
import { formatDateDisplay } from "@/lib/utils";

interface DeleteDeliveryNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deliveryNoteId: string;
  deliveryNumber: string;
  date: string;
  schoolName: string;
  redirectToList?: boolean;
}

export function DeleteDeliveryNoteDialog({ open, onOpenChange, deliveryNoteId, deliveryNumber, date, schoolName, redirectToList = false }: DeleteDeliveryNoteDialogProps) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await deleteDeliveryNoteAction(deliveryNoteId, deliveryNumber, date, reason);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      onOpenChange(false);
      setReason("");
      if (redirectToList) router.replace("/conduces");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (isPending) return;
      if (!nextOpen) setReason("");
      onOpenChange(nextOpen);
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Eliminar definitivamente este conduce?</DialogTitle>
          <DialogDescription>
            Conduce No. {deliveryNumber} del {formatDateDisplay(date)}, {schoolName}.
            Se eliminará de los listados y reportes. Esta acción no se puede deshacer.
            Podrá volver a registrar el mismo número seleccionando Manual en Nuevo Conduce.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="delete-reason">Motivo (opcional)</Label>
          <Textarea id="delete-reason" rows={3} maxLength={1000} disabled={isPending} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Error en la cantidad registrada" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Eliminar definitivamente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

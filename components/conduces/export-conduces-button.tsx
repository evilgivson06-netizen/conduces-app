"use client";

import { useTransition } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportDeliveryNotesAction } from "@/actions/delivery-notes.actions";
import { buildDeliveryNotesWorkbook, downloadWorkbook } from "@/lib/export-excel";
import { todayIsoInTimezone } from "@/lib/utils";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import type { DeliveryNotesFilters } from "@/types";

export function ExportConducesButton({ filters }: { filters: Omit<DeliveryNotesFilters, "page" | "pageSize"> }) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const rows = await exportDeliveryNotesAction(filters);
      if (rows.length === 0) {
        toast.error("No hay conduces para exportar con los filtros actuales.");
        return;
      }
      const workbook = buildDeliveryNotesWorkbook(rows);
      // Fase 32 V2: nombre de archivo con la fecha de hoy en hora de RD, no en UTC
      // (new Date().toISOString() puede caer en el día siguiente/anterior según la hora).
      downloadWorkbook(workbook, `Conduces_${todayIsoInTimezone(BUSINESS_TIMEZONE)}.xlsx`);
    });
  }

  return (
    <Button type="button" variant="outline" onClick={handleClick} disabled={isPending}>
      {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
      Exportar Excel
    </Button>
  );
}

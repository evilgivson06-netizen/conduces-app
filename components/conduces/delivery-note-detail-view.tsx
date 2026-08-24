"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { Pencil, Printer, Ban, RotateCcw, Loader2, Lock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { DownloadPdfButton } from "@/components/pdf/download-pdf-button";
import { ConduceIndividualPdf } from "@/components/pdf/conduce-individual-pdf";
import { CancelDeliveryNoteDialog } from "./cancel-delivery-note-dialog";
import { PrintTrigger } from "./print-trigger";
import { reactivateDeliveryNoteAction } from "@/actions/delivery-notes.actions";
import { formatDateDisplay, formatDateTimeDisplay, formatNumber } from "@/lib/utils";
import { permissions } from "@/lib/permissions";
import { DAMLAU_LOGO_PUBLIC_PATH } from "@/lib/brand-assets";
import type { Role } from "@/lib/constants";
import type { CompanySettings, DeliveryNoteWithSchool } from "@/types";

export function DeliveryNoteDetailView({
  note,
  company,
  role,
  isPeriodClosed = false,
}: {
  note: DeliveryNoteWithSchool;
  company: CompanySettings;
  role: Role;
  isPeriodClosed?: boolean;
}) {
  const router = useRouter();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const canEdit = permissions.canEditDeliveryNote(role) && note.status === "active" && !isPeriodClosed;
  const canCancel = permissions.canCancelDeliveryNote(role) && note.status === "active" && !isPeriodClosed;
  const canReactivate = permissions.canReactivateDeliveryNote(role) && note.status === "cancelled" && !isPeriodClosed;

  function handleReactivate() {
    startTransition(async () => {
      const result = await reactivateDeliveryNoteAction(note.id);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  }

  return (
    <div>
      <PrintTrigger />

      {isPeriodClosed && (
        <div className="no-print mb-4 flex items-center gap-2 rounded-md border border-border bg-muted/30 px-4 py-2 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> El período de este conduce está cerrado: no se puede editar, anular ni reactivar hasta que un administrador lo reabra.
        </div>
      )}

      <div className="no-print mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Conduce No. {note.delivery_number}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{note.school_name_snapshot}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <Button variant="outline" asChild>
              <Link href={`/conduces/${note.id}/editar`}>
                <Pencil className="h-4 w-4" /> Editar
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Imprimir
          </Button>
          <DownloadPdfButton
            fileName={`Conduce_${note.delivery_number}.pdf`}
            document={
              <ConduceIndividualPdf
                note={{
                  deliveryNumber: note.delivery_number,
                  date: note.date,
                  schoolName: note.school_name_snapshot,
                  schoolCode: note.school_code_snapshot,
                  director: note.director_snapshot,
                  phone: note.phone_snapshot,
                  address: note.address_snapshot,
                  municipality: note.municipality_snapshot,
                  regionalDistrict: note.regional_district_snapshot,
                  serviceType: note.service_type,
                  productDescription: note.product_description,
                  rationQuantity: note.ration_quantity,
                  observations: note.observations,
                  status: note.status,
                }}
                company={{
                  companyName: company.company_name,
                  rnc: company.rnc,
                  phone: company.phone,
                  email: company.email,
                  address: company.address,
                  logoUrl: company.logo_url,
                }}
              />
            }
          />
          {canCancel && (
            <Button variant="destructive" onClick={() => setCancelOpen(true)}>
              <Ban className="h-4 w-4" /> Eliminar / Anular
            </Button>
          )}
          {canReactivate && (
            <Button variant="outline" onClick={handleReactivate} disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              Reactivar conduce
            </Button>
          )}
        </div>
      </div>

      <Card className="print:border-none print:shadow-none">
        <CardContent className="p-8">
          <div className="mb-6 flex items-start justify-between border-b border-border pb-4">
            <div className="flex items-start gap-4">
              <Image src={DAMLAU_LOGO_PUBLIC_PATH} alt="DAMLAU SRL." width={507} height={80} className="h-14 w-auto max-w-72 object-contain" priority />
              <div className="pt-1">
                <p className="text-sm text-muted-foreground">
                  {[company.rnc ? `RNC: ${company.rnc}` : null, company.phone, company.email].filter(Boolean).join("  •  ")}
                </p>
                {company.address && <p className="text-sm text-muted-foreground">{company.address}</p>}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xl font-semibold text-primary">CONDUCE No. {note.delivery_number}</p>
              <p className="text-sm text-muted-foreground">Fecha: {formatDateDisplay(note.date)}</p>
              <div className="mt-1 flex justify-end">
                <StatusBadge status={note.status} />
              </div>
            </div>
          </div>

          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">Centro escolar</h2>
          <div className="mb-6 grid grid-cols-1 gap-x-6 gap-y-3 rounded-md border border-border p-4 text-sm sm:grid-cols-2">
            <Field label="Centro" value={note.school_name_snapshot} />
            <Field label="Código" value={note.school_code_snapshot} />
            <Field label="Director" value={note.director_snapshot} />
            <Field label="Teléfono" value={note.phone_snapshot} />
            <Field label="Dirección" value={note.address_snapshot} />
            <Field label="Provincia o Municipio" value={note.municipality_snapshot} />
            <Field label="Regional/Distrito" value={note.regional_district_snapshot} />
          </div>

          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">Detalle</h2>
          <div className="mb-6 overflow-hidden rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-3 text-left">Tipo</th>
                  <th className="p-3 text-left">Descripción del producto</th>
                  <th className="p-3 text-right">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="whitespace-pre-line p-3 align-top">{note.service_type}</td>
                  <td className="whitespace-pre-line p-3 align-top">{note.product_description || "-"}</td>
                  <td className="p-3 text-right align-top tabular-nums">{formatNumber(note.ration_quantity)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">Observaciones</h2>
          <div className="mb-10 min-h-16 rounded-md border border-border p-4 text-sm">
            {note.observations || "-"}
          </div>

          {note.status === "cancelled" && (
            <div className="mb-6 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-medium text-destructive">Conduce anulado</p>
              {note.cancel_reason && <p className="mt-1 text-muted-foreground">Motivo: {note.cancel_reason}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {formatDateTimeDisplay(note.cancelled_at)}
              </p>
            </div>
          )}

          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">Firmas y sellos</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-border p-4">
              <p className="mb-8 text-center text-xs font-semibold uppercase tracking-wide text-primary">Suplidor</p>
              <div className="mb-6 border-t border-foreground pt-2 text-center text-xs text-muted-foreground">
                Firma
              </div>
              <div className="flex min-h-28 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                Sello del suplidor
              </div>
            </div>

            <div className="rounded-md border border-border p-4">
              <p className="mb-5 text-center text-xs font-semibold uppercase tracking-wide text-primary">Centro escolar</p>
              <div className="mb-5 border-t border-foreground pt-2 text-center text-xs text-muted-foreground">
                Nombre
              </div>
              <div className="mb-5 grid grid-cols-2 gap-6">
                <div className="border-t border-foreground pt-2 text-center text-xs text-muted-foreground">Fecha</div>
                <div className="border-t border-foreground pt-2 text-center text-xs text-muted-foreground">Hora</div>
              </div>
              <div className="flex min-h-28 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                Sello del centro
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="no-print mt-4 text-xs text-muted-foreground">
        Registrado el {formatDateTimeDisplay(note.created_at)}
        {note.updated_at !== note.created_at && ` · Última edición: ${formatDateTimeDisplay(note.updated_at)}`}
      </p>

      <CancelDeliveryNoteDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        deliveryNoteId={note.id}
        deliveryNumber={note.delivery_number}
      />
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p>{value || "-"}</p>
    </div>
  );
}

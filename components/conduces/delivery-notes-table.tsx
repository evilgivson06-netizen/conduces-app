"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Eye, Pencil, Printer, Trash2, MoreHorizontal, RotateCcw, Loader2, Lock } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { SortableHeader } from "@/components/shared/sortable-header";
import { DeleteDeliveryNoteDialog } from "./delete-delivery-note-dialog";
import { DownloadPdfButton } from "@/components/pdf/download-pdf-button";
import { ConduceIndividualPdf } from "@/components/pdf/conduce-individual-pdf";
import { reactivateDeliveryNoteAction } from "@/actions/delivery-notes.actions";
import { formatDateDisplay, formatNumber, isDateInClosedPeriod } from "@/lib/utils";
import { permissions } from "@/lib/permissions";
import type { Role } from "@/lib/constants";
import type { CompanySettings, DeliveryNoteWithSchool } from "@/types";
import { FilePlus2 } from "lucide-react";

export function DeliveryNotesTable({
  notes,
  role,
  company,
  closedPeriods = [],
}: {
  notes: DeliveryNoteWithSchool[];
  role: Role;
  company: CompanySettings;
  closedPeriods?: string[];
}) {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<DeliveryNoteWithSchool | null>(null);
  const [isPending, startTransition] = useTransition();
  const canEdit = permissions.canEditDeliveryNote(role);
  const canDelete = permissions.canDeleteDeliveryNote(role);
  const canReactivate = permissions.canReactivateDeliveryNote(role);

  function handleReactivate(id: string) {
    startTransition(async () => {
      const result = await reactivateDeliveryNoteAction(id);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  }

  if (notes.length === 0) {
    return (
      <EmptyState
        title="Todavía no hay conduces registrados."
        description="Ajuste los filtros o registre un nuevo conduce."
        action={
          permissions.canCreateDeliveryNote(role) ? (
            <Button asChild>
              <Link href="/conduces/nuevo">
                <FilePlus2 className="h-4 w-4" />
                Crear primer conduce
              </Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead><SortableHeader label="Fecha" sortKey="date" /></TableHead>
            <TableHead><SortableHeader label="No. Conduce" sortKey="delivery_number" /></TableHead>
            <TableHead><SortableHeader label="Código" sortKey="school_code_snapshot" /></TableHead>
            <TableHead><SortableHeader label="Centro" sortKey="school_name_snapshot" /></TableHead>
            <TableHead className="text-right"><SortableHeader label="Cantidad" sortKey="ration_quantity" className="ml-auto" /></TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {notes.map((note) => {
            const noteClosed = isDateInClosedPeriod(closedPeriods, note.date);
            return (
              <TableRow key={note.id}>
                <TableCell>{formatDateDisplay(note.date)}</TableCell>
                <TableCell className="font-mono">{note.delivery_number}</TableCell>
                <TableCell className="font-mono">{note.school_code_snapshot}</TableCell>
                <TableCell className="max-w-56 truncate">{note.school_name_snapshot}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(note.ration_quantity)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={note.status} />
                    {noteClosed && <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-label="Período cerrado" />}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="Acciones" disabled={isPending}>
                        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/conduces/${note.id}`}>
                          <Eye className="h-4 w-4" /> Ver
                        </Link>
                      </DropdownMenuItem>
                      {canEdit && note.status === "active" && !noteClosed && (
                        <DropdownMenuItem asChild>
                          <Link href={`/conduces/${note.id}/editar`}>
                            <Pencil className="h-4 w-4" /> Editar
                          </Link>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem asChild>
                        <Link href={`/conduces/${note.id}?print=1`}>
                          <Printer className="h-4 w-4" /> Imprimir
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <div className="px-2 py-1">
                        <DownloadPdfButtonRow note={note} company={company} />
                      </div>
                      {canDelete && !noteClosed && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onSelect={(e) => {
                              e.preventDefault();
                              setDeleteTarget(note);
                            }}
                          >
                            <Trash2 className="h-4 w-4" /> Eliminar definitivamente
                          </DropdownMenuItem>
                        </>
                      )}
                      {canReactivate && note.status === "cancelled" && !noteClosed && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={(e) => { e.preventDefault(); handleReactivate(note.id); }}>
                            <RotateCcw className="h-4 w-4" /> Reactivar conduce
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {deleteTarget && (
        <DeleteDeliveryNoteDialog
          open={!!deleteTarget}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          deliveryNoteId={deleteTarget.id}
          deliveryNumber={deleteTarget.delivery_number}
          date={deleteTarget.date}
          schoolName={deleteTarget.school_name_snapshot}
        />
      )}
    </>
  );
}

function DownloadPdfButtonRow({ note, company }: { note: DeliveryNoteWithSchool; company: CompanySettings }) {
  return (
    <DownloadPdfButton
      variant="ghost"
      label="Descargar PDF"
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
  );
}

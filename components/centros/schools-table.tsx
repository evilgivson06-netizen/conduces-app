"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Pencil, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { setSchoolActiveAction } from "@/actions/schools.actions";
import { formatNumber } from "@/lib/utils";
import type { School } from "@/types";
import type { Role } from "@/lib/constants";
import { permissions } from "@/lib/permissions";

export function SchoolsTable({ schools, role }: { schools: School[]; role: Role }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [toggleTarget, setToggleTarget] = useState<School | null>(null);
  const canManage = permissions.canManageSchools(role);

  function confirmToggle() {
    if (!toggleTarget) return;
    const nextActive = !toggleTarget.active;
    startTransition(async () => {
      const result = await setSchoolActiveAction(toggleTarget.id, nextActive);
      if (!result.success) {
        toast.error(result.message);
      } else {
        toast.success(result.message);
        router.refresh();
      }
      setToggleTarget(null);
    });
  }

  if (schools.length === 0) {
    return (
      <EmptyState
        title="No se encontraron centros escolares"
        description="Ajusta los filtros o registra un nuevo centro."
        action={
          canManage ? (
            <Button asChild>
              <Link href="/centros/nuevo">+ Nuevo Centro</Link>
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
            <TableHead>Código</TableHead>
            <TableHead>Centro</TableHead>
            <TableHead>Director</TableHead>
            <TableHead>Municipio</TableHead>
            <TableHead className="text-right">Raciones habituales</TableHead>
            <TableHead>Estado</TableHead>
            {canManage && <TableHead className="text-right">Acciones</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {schools.map((school) => (
            <TableRow key={school.id}>
              <TableCell className="font-mono">{school.code}</TableCell>
              <TableCell className="max-w-64">{school.name}</TableCell>
              <TableCell className="max-w-48 truncate">{school.director || "-"}</TableCell>
              <TableCell>{school.municipality || "-"}</TableCell>
              <TableCell className="text-right tabular-nums">
                {school.default_rations ? formatNumber(school.default_rations) : "-"}
              </TableCell>
              <TableCell>
                <Badge variant={school.active ? "success" : "outline"}>{school.active ? "Activo" : "Inactivo"}</Badge>
              </TableCell>
              {canManage && (
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/centros/${school.id}/editar`} aria-label="Editar">
                        <Pencil className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setToggleTarget(school)} aria-label={school.active ? "Desactivar" : "Reactivar"}>
                      {school.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                    </Button>
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ConfirmDialog
        open={!!toggleTarget}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={toggleTarget?.active ? "¿Desactivar este centro?" : "¿Reactivar este centro?"}
        description={
          toggleTarget?.active
            ? `${toggleTarget?.name} dejará de aparecer al registrar nuevos conduces. El historial de conduces existentes no se modifica.`
            : `${toggleTarget?.name} volverá a estar disponible para registrar nuevos conduces.`
        }
        confirmLabel={toggleTarget?.active ? "Desactivar" : "Reactivar"}
        isLoading={isPending}
        onConfirm={confirmToggle}
      />
    </>
  );
}

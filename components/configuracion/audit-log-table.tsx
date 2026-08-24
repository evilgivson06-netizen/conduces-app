import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTimeDisplay } from "@/lib/utils";
import { AUDIT_ACTION_LABELS } from "@/lib/audit-actions";
import type { AuditLog } from "@/types";

const ENTITY_LABELS: Record<string, string> = {
  delivery_note: "conduce",
  school: "centro",
  company_settings: "configuración",
  menu: "menú",
  monthly_closing: "período contable",
};

export function AuditLogTable({ logs }: { logs: (AuditLog & { profiles?: { full_name: string | null } | null })[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Actividad reciente</CardTitle>
        <CardDescription>Bitácora de auditoría: quién hizo qué y cuándo.</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {logs.length === 0 ? (
          <div className="p-6">
            <EmptyState title="Sin actividad registrada todavía" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>Acción</TableHead>
                <TableHead>Entidad</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap text-sm">{formatDateTimeDisplay(log.created_at)}</TableCell>
                  <TableCell className="text-sm">{log.profiles?.full_name || "Sistema"}</TableCell>
                  <TableCell className="text-sm">{AUDIT_ACTION_LABELS[log.action] ?? log.action}</TableCell>
                  <TableCell className="text-sm">
                    {ENTITY_LABELS[log.entity_type] ?? log.entity_type}
                    {log.entity_id && log.entity_type !== "monthly_closing" ? ` #${log.entity_id.slice(0, 8)}` : log.entity_id ? ` (${log.entity_id})` : ""}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

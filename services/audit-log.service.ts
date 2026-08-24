import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database.types";
import type { AuditLog, PaginatedResult } from "@/types";

type Client = SupabaseClient<Database>;

export interface LogActionInput {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Registra una acción en la bitácora de auditoría. Se llama desde las
 * server actions después de una escritura exitosa. Si falla (por ejemplo,
 * por una condición de RLS inesperada) solo se registra en consola: nunca
 * debe tumbar la operación principal que el usuario sí quería hacer.
 */
export async function logAction(supabase: Client, input: LogActionInput): Promise<void> {
  const { error } = await supabase.from("audit_logs").insert({
    user_id: input.userId,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId ?? null,
    metadata: (input.metadata as Json) ?? null,
  });

  if (error) {
    console.error("logAction error", error.message);
  }
}

export type AuditLogWithUser = AuditLog & { profiles: { full_name: string | null } | null };

export async function getAuditLogs(
  supabase: Client,
  params: { page?: number; pageSize?: number; entityType?: string } = {},
): Promise<PaginatedResult<AuditLogWithUser>> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("audit_logs")
    .select("*, profiles ( full_name )", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.entityType) {
    query = query.eq("entity_type", params.entityType);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("getAuditLogs error", error.message);
    return { rows: [], count: 0, page, pageSize };
  }

  return { rows: (data as unknown as AuditLogWithUser[]) ?? [], count: count ?? 0, page, pageSize };
}

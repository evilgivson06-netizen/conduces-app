/**
 * Nombres de acción para la bitácora de auditoría (audit_logs.action).
 *
 * Centralizados aquí para que ningún componente/action invente su propio
 * texto suelto (Fase 31 V2: no reimplementar la misma lógica en varios
 * lugares) y para que coincidan exactamente con los nombres pedidos en la
 * Fase 17 de la V2 (MONTH_CLOSED, MONTH_REOPENED, DELIVERY_CREATED, etc.).
 *
 * Nota de compatibilidad: los registros de auditoría creados por la versión
 * 1 del sistema usan strings en minúscula ("created", "cancelled", ...).
 * Esos registros históricos no se tocan (audit_logs.action es texto libre,
 * no un enum) — a partir de esta versión, todo evento nuevo usa estas
 * constantes. AuditLogTable traduce ambos formatos a español.
 */
export const AUDIT_ACTIONS = {
  DELIVERY_CREATED: "DELIVERY_CREATED",
  DELIVERY_CREATED_BATCH: "DELIVERY_CREATED_BATCH",
  DELIVERY_IMPORTED: "DELIVERY_IMPORTED",
  DELIVERY_UPDATED: "DELIVERY_UPDATED",
  DELIVERY_CANCELLED: "DELIVERY_CANCELLED",
  DELIVERY_DELETED: "DELIVERY_DELETED",
  DELIVERY_REACTIVATED: "DELIVERY_REACTIVATED",
  SCHOOL_CREATED: "SCHOOL_CREATED",
  SCHOOL_UPDATED: "SCHOOL_UPDATED",
  SCHOOL_ACTIVATED: "SCHOOL_ACTIVATED",
  SCHOOL_DEACTIVATED: "SCHOOL_DEACTIVATED",
  SCHOOL_IMPORTED: "SCHOOL_IMPORTED",
  MENU_CREATED: "MENU_CREATED",
  MENU_UPDATED: "MENU_UPDATED",
  COMPANY_SETTINGS_UPDATED: "COMPANY_SETTINGS_UPDATED",
  NUMBERING_UPDATED: "NUMBERING_UPDATED",
  MONTH_CLOSED: "MONTH_CLOSED",
  MONTH_REOPENED: "MONTH_REOPENED",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

/** Etiquetas en español para mostrar en la bitácora (Configuración → Actividad). */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  [AUDIT_ACTIONS.DELIVERY_CREATED]: "creó un conduce",
  [AUDIT_ACTIONS.DELIVERY_CREATED_BATCH]: "creó conduces (registro rápido)",
  [AUDIT_ACTIONS.DELIVERY_IMPORTED]: "importó conduces desde Excel",
  [AUDIT_ACTIONS.DELIVERY_UPDATED]: "editó un conduce",
  [AUDIT_ACTIONS.DELIVERY_CANCELLED]: "anuló un conduce",
  [AUDIT_ACTIONS.DELIVERY_DELETED]: "eliminó definitivamente un conduce",
  [AUDIT_ACTIONS.DELIVERY_REACTIVATED]: "reactivó un conduce",
  [AUDIT_ACTIONS.SCHOOL_CREATED]: "creó un centro",
  [AUDIT_ACTIONS.SCHOOL_UPDATED]: "editó un centro",
  [AUDIT_ACTIONS.SCHOOL_ACTIVATED]: "reactivó un centro",
  [AUDIT_ACTIONS.SCHOOL_DEACTIVATED]: "desactivó un centro",
  [AUDIT_ACTIONS.SCHOOL_IMPORTED]: "importó centros",
  [AUDIT_ACTIONS.MENU_CREATED]: "creó un menú",
  [AUDIT_ACTIONS.MENU_UPDATED]: "editó un menú",
  [AUDIT_ACTIONS.COMPANY_SETTINGS_UPDATED]: "actualizó la configuración de la empresa",
  [AUDIT_ACTIONS.NUMBERING_UPDATED]: "cambió la numeración",
  [AUDIT_ACTIONS.MONTH_CLOSED]: "cerró un período contable",
  [AUDIT_ACTIONS.MONTH_REOPENED]: "reabrió un período contable",
  // Compatibilidad con registros de la v1 (texto en minúscula).
  created: "creó",
  created_batch: "creó (registro rápido)",
  updated: "editó",
  cancelled: "anuló",
  activated: "reactivó",
  deactivated: "desactivó",
  imported: "importó",
  updated_numbering: "cambió la numeración",
};

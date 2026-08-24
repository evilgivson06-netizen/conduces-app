import type { Role } from "./constants";

/**
 * Reglas de permisos por rol. Esto es una capa de conveniencia para la UI
 * (mostrar/ocultar botones); la autorización real y definitiva vive en las
 * políticas RLS de Postgres (supabase/migrations/0003_rls_policies.sql),
 * que son las que de verdad impiden una escritura no autorizada.
 */
export const permissions = {
  canManageSchools(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canImportSchools(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canCreateDeliveryNote(role: Role | null | undefined): boolean {
    return role === "admin" || role === "digitador";
  },
  canEditDeliveryNote(role: Role | null | undefined): boolean {
    return role === "admin" || role === "digitador";
  },
  canCancelDeliveryNote(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canReactivateDeliveryNote(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canRequestNumbering(role: Role | null | undefined): boolean {
    return role === "admin" || role === "digitador";
  },
  canCloseMonth(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canReopenMonth(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canManageMenus(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canManageCompanySettings(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canManageNumbering(role: Role | null | undefined): boolean {
    return role === "admin";
  },
  canViewReports(): boolean {
    return true;
  },
};

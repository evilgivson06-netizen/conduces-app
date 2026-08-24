import type { Database } from "./database.types";

export type School = Database["public"]["Tables"]["schools"]["Row"];
export type SchoolInsert = Database["public"]["Tables"]["schools"]["Insert"];
export type SchoolUpdate = Database["public"]["Tables"]["schools"]["Update"];

export type Menu = Database["public"]["Tables"]["menus"]["Row"];

export type DeliveryNote = Database["public"]["Tables"]["delivery_notes"]["Row"];
export type DeliveryNoteInsert = Database["public"]["Tables"]["delivery_notes"]["Insert"];

export type DeliveryNoteWithSchool = DeliveryNote & {
  schools: Pick<School, "id" | "code" | "name" | "active"> | null;
};

export type CompanySettings = Database["public"]["Tables"]["company_settings"]["Row"];

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export type AuditLog = Database["public"]["Tables"]["audit_logs"]["Row"];

export interface SchoolSearchResult {
  id: string;
  code: string;
  name: string;
  director: string | null;
  phone: string | null;
  address: string | null;
  province: string | null;
  municipality: string | null;
  regional_district: string | null;
  default_rations: number | null;
}

export interface QuickEntryRow {
  clientId: string;
  deliveryNumber: string;
  code: string;
  schoolId: string | null;
  schoolName: string;
  rationQuantity: string;
  error?: string;
}

export interface DeliveryNotesFilters {
  dateFrom?: string;
  dateTo?: string;
  code?: string;
  schoolName?: string;
  schoolId?: string;
  deliveryNumber?: string;
  query?: string;
  status?: "active" | "cancelled" | "all";
  page?: number;
  pageSize?: number;
  sortBy?: "date" | "delivery_number" | "school_code_snapshot" | "school_name_snapshot" | "ration_quantity";
  sortDir?: "asc" | "desc";
}

export interface PaginatedResult<T> {
  rows: T[];
  count: number;
  page: number;
  pageSize: number;
}

export interface DashboardStats {
  deliveriesToday: number;
  rationsToday: number;
  schoolsServedToday: number;
  rationsThisMonth: number;
}

export interface GeneralReportTotals {
  totalDeliveries: number;
  uniqueSchools: number;
  totalRations: number;
}

export interface ActionResult<T = undefined> {
  success: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string[]>;
}

// ---------------------------------------------------------------------------
// Cierre Mensual (V2)
// ---------------------------------------------------------------------------

export type MonthlyClosing = Database["public"]["Tables"]["monthly_closings"]["Row"];
export type MonthlyClosingStatus = "open" | "closed";

export interface PeriodStatus {
  year: number;
  month: number;
  status: MonthlyClosingStatus;
  closedAt: string | null;
  closedByName: string | null;
  reopenedAt: string | null;
  reopenedByName: string | null;
  reopenReason: string | null;
}

export interface MonthlyClosingSummary extends PeriodStatus {
  totalConduces: number;
  totalRations: number;
  schoolsServed: number;
  daysWithDeliveries: number;
  dailyAverage: number;
  averagePerNote: number;
}

export interface PreviousMonthComparison {
  currentYear: number;
  currentMonth: number;
  previousYear: number;
  previousMonth: number;
  currentRations: number;
  previousRations: number;
  difference: number;
  percentChange: number | null;
}

export interface BySchoolSummaryRow {
  schoolId: string;
  code: string;
  name: string;
  deliveries: number;
  rations: number;
}

export interface ByDaySummaryRow {
  date: string;
  deliveries: number;
  schools: number;
  rations: number;
}

export interface ClosingProblemRow {
  id: string;
  date: string;
  deliveryNumber: string;
  reason: string;
}

export interface CloseMonthResult {
  success: boolean;
  message: string;
  problems?: ClosingProblemRow[];
}

export interface ClosingsHistoryRow {
  year: number;
  month: number;
  status: MonthlyClosingStatus;
  totalConduces: number;
  totalRations: number;
  closedAt: string | null;
  closedByName: string | null;
}

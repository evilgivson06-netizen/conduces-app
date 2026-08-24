"use server";

import { createClient } from "@/lib/supabase/server";
import * as reportsService from "@/services/reports.service";
import type { GeneralReportParams, BySchoolReportParams } from "@/services/reports.service";

export async function getGeneralReportAction(params: GeneralReportParams) {
  const supabase = await createClient();
  return reportsService.getGeneralReport(supabase, params);
}

export async function getReportBySchoolAction(params: BySchoolReportParams) {
  const supabase = await createClient();
  return reportsService.getReportBySchool(supabase, params);
}

export async function getMonthlyReportAction(year: number, month: number) {
  const supabase = await createClient();
  return reportsService.getMonthlyReport(supabase, year, month);
}

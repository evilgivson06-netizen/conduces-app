import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { CompanySettings } from "@/types";

type Client = SupabaseClient<Database>;

const DEFAULTS: CompanySettings = {
  id: 1,
  company_name: "DAMLAU SRL.",
  rnc: null,
  phone: null,
  email: null,
  address: null,
  logo_url: null,
  date_format: "DD/MM/YYYY",
  updated_at: new Date().toISOString(),
};

export async function getCompanySettings(supabase: Client): Promise<CompanySettings> {
  const { data, error } = await supabase.from("company_settings").select("*").eq("id", 1).maybeSingle();

  if (error) {
    console.error("getCompanySettings error", error.message);
  }

  return data ?? DEFAULTS;
}

export interface CompanySettingsInput {
  companyName: string;
  rnc: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  dateFormat: string;
  logoUrl?: string | null;
}

export async function updateCompanySettings(supabase: Client, values: CompanySettingsInput) {
  return supabase
    .from("company_settings")
    .upsert({
      id: 1,
      company_name: values.companyName,
      rnc: values.rnc || null,
      phone: values.phone || null,
      email: values.email || null,
      address: values.address || null,
      date_format: values.dateFormat,
      ...(values.logoUrl !== undefined ? { logo_url: values.logoUrl } : {}),
    })
    .select("*")
    .single();
}

export async function getNextDeliveryNumberPreview(supabase: Client): Promise<string | null> {
  const { data, error } = await supabase.rpc("next_delivery_number_preview");
  if (error) {
    console.error("getNextDeliveryNumberPreview error", error.message);
    return null;
  }
  return data;
}

export async function adminSetNextDeliveryNumber(supabase: Client, newStart: number) {
  return supabase.rpc("admin_set_next_delivery_number", { new_start: newStart });
}

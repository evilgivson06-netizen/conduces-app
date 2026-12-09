import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { buildConducesTransferWorkbook, type ConduceExportRow } from "@/lib/conduces-transfer";
import { todayIsoInTimezone } from "@/lib/utils";
import { BUSINESS_TIMEZONE } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  if (profile?.role !== "admin" || !profile.active) {
    return new Response("Solo un administrador activo puede exportar todos los conduces.", { status: 403 });
  }

  const rows: ConduceExportRow[] = [];
  let cursor: string | undefined;
  for (;;) {
    let query = supabase.from("delivery_notes")
      .select("id,date,delivery_number,school_code_snapshot,school_name_snapshot,ration_quantity,service_type,product_description,observations,status,cancelled_at,cancel_reason")
      .order("id")
      .limit(500);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error) {
      console.error("Exportar todos los conduces", error.code);
      return new Response("No se pudo completar la exportación. Intente nuevamente.", { status: 500 });
    }
    const last = data.at(-1);
    if (!last) break;
    rows.push(...data);
    cursor = last.id;
  }

  const workbook = buildConducesTransferWorkbook(rows);
  const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer;
  const filename = `Conduces_completo_${todayIsoInTimezone(BUSINESS_TIMEZONE)}.xlsx`;
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

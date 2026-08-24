import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { getDeliveryNoteById } from "@/services/delivery-notes.service";
import { getCompanySettings } from "@/services/company-settings.service";
import { getPeriodStatus } from "@/services/monthly-closing.service";
import { DeliveryNoteDetailView } from "@/components/conduces/delivery-note-detail-view";

// Next.js 14.2: params es un objeto síncrono (no Promise) — ver la nota
// equivalente en app/(app)/centros/[id]/editar/page.tsx.
export default async function ConduceDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const supabase = await createClient();
  const [profile, note, company] = await Promise.all([
    getCurrentProfile(supabase),
    getDeliveryNoteById(supabase, id),
    getCompanySettings(supabase),
  ]);

  if (!note) notFound();

  const [noteYear = 0, noteMonth = 0] = note.date.split("-").map(Number);
  const periodStatus = await getPeriodStatus(supabase, noteYear, noteMonth);

  return (
    <DeliveryNoteDetailView
      note={note}
      company={company}
      role={profile?.role ?? "consulta"}
      isPeriodClosed={periodStatus.status === "closed"}
    />
  );
}

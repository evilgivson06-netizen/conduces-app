import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/services/profiles.service";
import { getDeliveryNoteById } from "@/services/delivery-notes.service";
import { getPeriodStatus } from "@/services/monthly-closing.service";
import { permissions } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { DeliveryNoteForm } from "@/components/conduces/delivery-note-form";

// Next.js 14.2: params es un objeto síncrono (no Promise) — ver la nota
// equivalente en app/(app)/centros/[id]/editar/page.tsx.
export default async function EditarConducePage({ params }: { params: { id: string } }) {
  const { id } = params;
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!permissions.canEditDeliveryNote(profile?.role)) {
    redirect(`/conduces/${id}`);
  }

  const note = await getDeliveryNoteById(supabase, id);
  if (!note) notFound();

  if (note.status !== "active") {
    redirect(`/conduces/${id}`);
  }

  const [noteYear = 0, noteMonth = 0] = note.date.split("-").map(Number);
  const periodStatus = await getPeriodStatus(supabase, noteYear, noteMonth);
  if (periodStatus.status === "closed") {
    // Fase 15 V2: ni siquiera un admin edita directamente un período cerrado — debe reabrirlo primero.
    redirect(`/conduces/${id}`);
  }

  return (
    <div>
      <PageHeader title="Editar Conduce" description={`No. ${note.delivery_number} — ${note.school_name_snapshot}`} />
      <DeliveryNoteForm mode="edit" initialDate={note.date} existingNote={note} />
    </div>
  );
}

"use client";

import { useEffect } from "react";

/**
 * Advierte al usuario si intenta cerrar o recargar la pestaña con cambios
 * sin guardar (evento `beforeunload`, estándar del navegador).
 *
 * Nota: el App Router de Next.js 14 no ofrece todavía un mecanismo estable
 * para interceptar la navegación interna (clic en el Sidebar u otro Link)
 * de la misma forma que lo hacía React Router. Por eso esta protección
 * cubre el caso más importante (cerrar pestaña/navegador con datos sin
 * guardar) y los formularios además muestran un botón "Cancelar" explícito
 * en vez de fiarse de un guardado automático.
 */
export function useUnsavedChangesWarning(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);
}

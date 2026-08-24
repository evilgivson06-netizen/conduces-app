"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/** Si la URL trae ?print=1, dispara automáticamente el diálogo de impresión del navegador. */
export function PrintTrigger() {
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("print") === "1") {
      const timer = setTimeout(() => window.print(), 300);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  return null;
}

"use client";

import { useState } from "react";
import type { ReactElement } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface DownloadPdfButtonProps {
  document: ReactElement;
  fileName: string;
  label?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
}

/** Genera el PDF en el navegador (@react-pdf/renderer) y lo descarga. */
export function DownloadPdfButton({ document, fileName, label = "Descargar PDF", variant = "outline" }: DownloadPdfButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);

  async function handleDownload() {
    setIsGenerating(true);
    try {
      const { pdf } = await import("@react-pdf/renderer");
      const blob = await pdf(document).toBlob();
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = fileName;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      toast.error("❌ No fue posible generar el PDF.");
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <Button type="button" variant={variant} onClick={handleDownload} disabled={isGenerating}>
      {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      {label}
    </Button>
  );
}

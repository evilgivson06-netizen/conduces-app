"use client";

import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DownloadExcelButton({ onClick, label = "Exportar Excel" }: { onClick: () => void; label?: string }) {
  return (
    <Button type="button" variant="outline" onClick={onClick}>
      <FileSpreadsheet className="h-4 w-4" />
      {label}
    </Button>
  );
}

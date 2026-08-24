"use client";

import { useState } from "react";
import Image from "next/image";
import { Loader2, Upload, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

export function LogoUploader({ initialUrl, onUploaded }: { initialUrl: string | null; onUploaded: (url: string) => void }) {
  const [preview, setPreview] = useState<string | null>(initialUrl);
  const [isUploading, setIsUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("El logo debe ser un archivo de imagen.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      toast.error("El logo no debe superar 2MB.");
      return;
    }

    setIsUploading(true);
    try {
      const supabase = createClient();
      const extension = file.name.split(".").pop() || "png";
      const path = `logo-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage.from("company-assets").upload(path, file, {
        upsert: true,
        cacheControl: "3600",
      });

      if (uploadError) {
        toast.error("❌ No fue posible subir el logo.");
        return;
      }

      const { data } = supabase.storage.from("company-assets").getPublicUrl(path);
      setPreview(data.publicUrl);
      onUploaded(data.publicUrl);
      toast.success("Logo actualizado. No olvide guardar la configuración.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label>Logo de la empresa</Label>
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/30">
          {preview ? (
            <Image src={preview} alt="Logo" width={64} height={64} className="h-full w-full object-contain" unoptimized />
          ) : (
            <ImageIcon className="h-6 w-6 text-muted-foreground" />
          )}
        </div>
        <label>
          <Button type="button" variant="outline" disabled={isUploading} asChild>
            <span className="cursor-pointer">
              {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Subir logo
            </span>
          </Button>
          <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} disabled={isUploading} />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">PNG o JPG, máximo 2MB.</p>
    </div>
  );
}

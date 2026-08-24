"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, Printer, FilePlus2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DownloadPdfButton } from "@/components/pdf/download-pdf-button";
import { ConduceIndividualPdf } from "@/components/pdf/conduce-individual-pdf";
import { getCompanySettingsAction } from "@/actions/company-settings.actions";
import type { CompanySettings } from "@/types";
import { formatNumber } from "@/lib/utils";

export interface SavedNoteData {
  id: string;
  deliveryNumber: string;
  date: string;
  schoolCode: string;
  schoolName: string;
  director: string | null;
  phone: string | null;
  address: string | null;
  municipality: string | null;
  regionalDistrict: string | null;
  serviceType: string;
  productDescription: string | null;
  rationQuantity: number;
  observations: string | null;
}

export function SaveSuccessPanel({ note, onCreateAnother }: { note: SavedNoteData; onCreateAnother: () => void }) {
  const [company, setCompany] = useState<CompanySettings | null>(null);

  useEffect(() => {
    getCompanySettingsAction().then(setCompany);
  }, []);

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success/10">
          <CheckCircle2 className="h-7 w-7 text-success" />
        </div>
        <div>
          <p className="text-lg font-semibold">✅ Conduce guardado correctamente</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Conduce No. {note.deliveryNumber} — {note.schoolName} ({formatNumber(note.rationQuantity)} raciones)
          </p>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <Button onClick={onCreateAnother}>
            <FilePlus2 className="h-4 w-4" />
            Crear otro conduce
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/conduces/${note.id}`}>
              <Eye className="h-4 w-4" />
              Ver conduce
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/conduces/${note.id}?print=1`}>
              <Printer className="h-4 w-4" />
              Imprimir
            </Link>
          </Button>
          {company && (
            <DownloadPdfButton
              fileName={`Conduce_${note.deliveryNumber}.pdf`}
              document={
                <ConduceIndividualPdf
                  note={{
                    deliveryNumber: note.deliveryNumber,
                    date: note.date,
                    schoolName: note.schoolName,
                    schoolCode: note.schoolCode,
                    director: note.director,
                    phone: note.phone,
                    address: note.address,
                    municipality: note.municipality,
                    regionalDistrict: note.regionalDistrict,
                    serviceType: note.serviceType,
                    productDescription: note.productDescription,
                    rationQuantity: note.rationQuantity,
                    observations: note.observations,
                    status: "active",
                  }}
                  company={{
                    companyName: company.company_name,
                    rnc: company.rnc,
                    phone: company.phone,
                    email: company.email,
                    address: company.address,
                    logoUrl: company.logo_url,
                  }}
                />
              }
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

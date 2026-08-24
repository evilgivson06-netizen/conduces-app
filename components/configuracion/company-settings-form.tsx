"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { companySettingsSchema, type CompanySettingsFormValues } from "@/lib/validators";
import { updateCompanySettingsAction } from "@/actions/company-settings.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LogoUploader } from "./logo-uploader";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import type { CompanySettings } from "@/types";

export function CompanySettingsForm({ settings, readOnly }: { settings: CompanySettings; readOnly: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [logoUrl, setLogoUrl] = useState<string | null>(settings.logo_url);

  const form = useForm<CompanySettingsFormValues>({
    resolver: zodResolver(companySettingsSchema),
    defaultValues: {
      companyName: settings.company_name,
      rnc: settings.rnc ?? "",
      phone: settings.phone ?? "",
      email: settings.email ?? "",
      address: settings.address ?? "",
      dateFormat: (settings.date_format as CompanySettingsFormValues["dateFormat"]) ?? "DD/MM/YYYY",
    },
  });

  useUnsavedChangesWarning(form.formState.isDirty && !isPending && !readOnly);

  function onSubmit(values: CompanySettingsFormValues) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("companyName", values.companyName);
      fd.set("rnc", values.rnc ?? "");
      fd.set("phone", values.phone ?? "");
      fd.set("email", values.email ?? "");
      fd.set("address", values.address ?? "");
      fd.set("dateFormat", values.dateFormat);
      if (logoUrl !== settings.logo_url) fd.set("logoUrl", logoUrl ?? "");

      const result = await updateCompanySettingsAction(fd);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Empresa</CardTitle>
        <CardDescription>Estos datos aparecen en los conduces y reportes impresos.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <fieldset disabled={readOnly || isPending} className="space-y-4">
            <LogoUploader initialUrl={settings.logo_url} onUploaded={setLogoUrl} />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="companyName">Nombre *</Label>
                <Input id="companyName" {...form.register("companyName")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rnc">RNC</Label>
                <Input id="rnc" {...form.register("rnc")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Teléfono</Label>
                <Input id="phone" {...form.register("phone")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Correo electrónico</Label>
                <Input id="email" type="email" {...form.register("email")} />
                {form.formState.errors.email && <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="address">Dirección</Label>
                <Input id="address" {...form.register("address")} />
              </div>
              <div className="space-y-1.5">
                <Label>Formato de fecha</Label>
                <Select value={form.watch("dateFormat")} onValueChange={(v) => form.setValue("dateFormat", v as CompanySettingsFormValues["dateFormat"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                    <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                    <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Actualmente la aplicación muestra las fechas en DD/MM/YYYY en toda la interfaz.</p>
              </div>
            </div>
          </fieldset>

          {!readOnly && (
            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Guardar configuración
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

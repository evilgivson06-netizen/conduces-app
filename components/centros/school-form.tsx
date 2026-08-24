"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { schoolSchema, type SchoolFormValues } from "@/lib/validators";
import { createSchoolAction, updateSchoolAction } from "@/actions/schools.actions";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DOMINICAN_PROVINCES } from "@/lib/constants";
import type { School } from "@/types";

function toFormData(values: SchoolFormValues): FormData {
  const fd = new FormData();
  fd.set("code", values.code);
  fd.set("name", values.name);
  fd.set("director", values.director ?? "");
  fd.set("phone", values.phone ?? "");
  fd.set("address", values.address ?? "");
  fd.set("province", values.province ?? "");
  fd.set("municipality", values.municipality ?? "");
  fd.set("regionalDistrict", values.regionalDistrict ?? "");
  fd.set("defaultRations", values.defaultRations != null ? String(values.defaultRations) : "");
  fd.set("active", values.active ? "true" : "false");
  return fd;
}

export function SchoolForm({ school }: { school?: School }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<SchoolFormValues>({
    resolver: zodResolver(schoolSchema),
    defaultValues: {
      code: school?.code ?? "",
      name: school?.name ?? "",
      director: school?.director ?? "",
      phone: school?.phone ?? "",
      address: school?.address ?? "",
      province: school?.province ?? "",
      municipality: school?.municipality ?? "",
      regionalDistrict: school?.regional_district ?? "",
      defaultRations: school?.default_rations ?? undefined,
      active: school?.active ?? true,
    },
  });

  useUnsavedChangesWarning(form.formState.isDirty && !isPending);

  function onSubmit(values: SchoolFormValues) {
    startTransition(async () => {
      const formData = toFormData(values);
      const result = school
        ? await updateSchoolAction(school.id, formData)
        : await createSchoolAction(formData);

      if (!result.success) {
        toast.error(result.message);
        if (result.fieldErrors) {
          for (const [field, messages] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof SchoolFormValues, { message: messages[0] });
          }
        }
        return;
      }

      toast.success(result.message);
      router.push("/centros");
      router.refresh();
    });
  }

  const errors = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Datos del centro</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="code">Código del centro *</Label>
            <Input id="code" placeholder="04600" {...form.register("code")} />
            {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="name">Nombre del centro *</Label>
            <Input id="name" placeholder="ESCUELA ANDRES BELLO" {...form.register("name")} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="director">Director</Label>
            <Input id="director" {...form.register("director")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Teléfono</Label>
            <Input id="phone" placeholder="809-000-0000" {...form.register("phone")} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="address">Dirección</Label>
            <Input id="address" placeholder="HATO SAN PEDRO" {...form.register("address")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="province">Provincia</Label>
            <Select value={form.watch("province") || undefined} onValueChange={(v) => form.setValue("province", v)}>
              <SelectTrigger id="province">
                <SelectValue placeholder="Seleccione una provincia" />
              </SelectTrigger>
              <SelectContent>
                {DOMINICAN_PROVINCES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="municipality">Municipio</Label>
            <Input id="municipality" placeholder="MONTE PLATA" {...form.register("municipality")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="regionalDistrict">Regional/Distrito</Label>
            <Input id="regionalDistrict" placeholder="1704" {...form.register("regionalDistrict")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="defaultRations">Cantidad habitual de raciones</Label>
            <Input id="defaultRations" type="number" min={1} placeholder="161" {...form.register("defaultRations")} />
            {errors.defaultRations && <p className="text-xs text-destructive">{String(errors.defaultRations.message)}</p>}
          </div>
          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2 sm:col-span-2">
            <div>
              <Label htmlFor="active-switch" className="font-medium">Centro activo</Label>
              <p className="text-xs text-muted-foreground">Los centros inactivos no aparecen al registrar nuevos conduces.</p>
            </div>
            <Switch id="active-switch" checked={form.watch("active")} onCheckedChange={(v) => form.setValue("active", v)} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/centros")} disabled={isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Guardar centro
        </Button>
      </div>
    </form>
  );
}

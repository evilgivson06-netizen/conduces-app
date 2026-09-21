"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, RefreshCw, Save, AlertTriangle } from "lucide-react";
import { deliveryNoteSchema, type DeliveryNoteFormValues } from "@/lib/validators";
import {
  createDeliveryNoteAction,
  updateDeliveryNoteAction,
  getNextDeliveryNumberAction,
  checkDuplicateNumberAction,
  checkPeriodClosedAction,
} from "@/actions/delivery-notes.actions";
import { getActiveMenusAction } from "@/actions/menus.actions";
import { SchoolCombobox } from "./school-combobox";
import { SaveSuccessPanel, type SavedNoteData } from "./save-success-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SERVICE_TYPES, DEFAULT_SERVICE_TYPE } from "@/lib/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import type { DeliveryNoteWithSchool, Menu, SchoolSearchResult } from "@/types";

interface DeliveryNoteFormProps {
  mode: "create" | "edit";
  initialDate: string;
  existingNote?: DeliveryNoteWithSchool;
}

function noteToSchoolResult(note: DeliveryNoteWithSchool): SchoolSearchResult {
  return {
    id: note.school_id,
    code: note.school_code_snapshot,
    name: note.school_name_snapshot,
    director: note.director_snapshot,
    phone: note.phone_snapshot,
    address: note.address_snapshot,
    province: null,
    municipality: note.municipality_snapshot,
    regional_district: note.regional_district_snapshot,
    default_rations: null,
  };
}

export function DeliveryNoteForm({ mode, initialDate, existingNote }: DeliveryNoteFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isFetchingNumber, setIsFetchingNumber] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<SchoolSearchResult | null>(
    existingNote ? noteToSchoolResult(existingNote) : null,
  );
  const [menus, setMenus] = useState<Menu[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [periodClosed, setPeriodClosed] = useState(false);
  const [savedNote, setSavedNote] = useState<SavedNoteData | null>(null);

  const form = useForm<DeliveryNoteFormValues>({
    resolver: zodResolver(deliveryNoteSchema),
    defaultValues: {
      date: existingNote?.date ?? initialDate,
      deliveryNumber: existingNote?.delivery_number ?? "",
      numberMode: "automatic",
      schoolId: existingNote?.school_id ?? "",
      rationQuantity: existingNote?.ration_quantity ?? undefined,
      serviceType: (existingNote?.service_type as (typeof SERVICE_TYPES)[number]) ?? DEFAULT_SERVICE_TYPE,
      menuId: existingNote?.menu_id ?? null,
      productDescription: existingNote?.product_description ?? "",
      observations: existingNote?.observations ?? "",
    },
  });

  const numberMode = form.watch("numberMode");
  const date = form.watch("date");
  const deliveryNumber = form.watch("deliveryNumber");
  const debouncedNumber = useDebouncedValue(deliveryNumber, 400);
  const debouncedDate = useDebouncedValue(date, 300);

  useUnsavedChangesWarning(form.formState.isDirty && !isPending && !savedNote);

  // Carga menús activos una vez.
  useEffect(() => {
    getActiveMenusAction().then(setMenus);
  }, []);

  function refreshAutomaticNumber() {
    setIsFetchingNumber(true);
    getNextDeliveryNumberAction()
      .then((next) => {
        if (next) form.setValue("deliveryNumber", next, { shouldValidate: true });
      })
      .finally(() => setIsFetchingNumber(false));
  }

  // Numeración automática: al montar (modo creación) y cada vez que se
  // vuelve a modo automático, se pide el próximo número al servidor.
  useEffect(() => {
    if (mode !== "create") return;
    if (numberMode !== "automatic") return;
    refreshAutomaticNumber();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numberMode, mode]);

  // Aviso amistoso de duplicado (la restricción real vive en la base de datos).
  useEffect(() => {
    if (!date || !debouncedNumber) {
      setDuplicateWarning(null);
      return;
    }
    checkDuplicateNumberAction(date, debouncedNumber, existingNote?.id).then((exists) => {
      setDuplicateWarning(exists ? `⚠️ Ya existe un conduce ${debouncedNumber} correspondiente al ${date}. Para reutilizar el número, un administrador debe eliminar definitivamente el conduce existente.` : null);
    });
  }, [date, debouncedNumber, existingNote?.id]);

  // Fase 26/27 V2: avisar de inmediato si la fecha elegida cae en un período
  // cerrado (crear retroactivo o mover un conduce hacia un mes cerrado). La
  // restricción real vive en la base de datos (trigger 0007); esto es solo
  // para no hacer esperar al usuario a que el envío falle.
  useEffect(() => {
    if (!debouncedDate) {
      setPeriodClosed(false);
      return;
    }
    let cancelled = false;
    checkPeriodClosedAction(debouncedDate).then((closed) => {
      if (!cancelled) setPeriodClosed(closed);
    });
    return () => {
      cancelled = true;
    };
  }, [debouncedDate]);

  function handleSelectSchool(school: SchoolSearchResult) {
    setSelectedSchool(school);
    form.setValue("schoolId", school.id, { shouldValidate: true });
    if (school.default_rations) {
      form.setValue("rationQuantity", school.default_rations, { shouldValidate: true });
    }
  }

  function handleSelectMenu(menuId: string) {
    const menu = menus.find((m) => m.id === menuId);
    if (!menu) return;
    form.setValue("menuId", menu.id);
    form.setValue("productDescription", menu.description);
  }

  function resetForCreateAnother() {
    setSavedNote(null);
    setSelectedSchool(null);
    form.reset({
      date: initialDate,
      deliveryNumber: "",
      numberMode: "automatic",
      schoolId: "",
      rationQuantity: undefined,
      serviceType: DEFAULT_SERVICE_TYPE,
      menuId: null,
      productDescription: "",
      observations: "",
    });
  }

  function onSubmit(values: DeliveryNoteFormValues) {
    const fd = new FormData();
    fd.set("date", values.date);
    fd.set("deliveryNumber", values.deliveryNumber);
    fd.set("numberMode", values.numberMode);
    fd.set("schoolId", values.schoolId);
    fd.set("rationQuantity", String(values.rationQuantity));
    fd.set("serviceType", values.serviceType);
    if (values.menuId) fd.set("menuId", values.menuId);
    fd.set("productDescription", values.productDescription ?? "");
    fd.set("observations", values.observations ?? "");

    startTransition(async () => {
      if (mode === "edit" && existingNote) {
        const result = await updateDeliveryNoteAction(existingNote.id, fd);
        if (!result.success) {
          toast.error(result.message);
          if (result.fieldErrors) {
            for (const [field, messages] of Object.entries(result.fieldErrors)) {
              form.setError(field as keyof DeliveryNoteFormValues, { message: messages[0] });
            }
          }
          return;
        }
        toast.success(result.message);
        router.push(`/conduces/${existingNote.id}`);
        router.refresh();
        return;
      }

      const result = await createDeliveryNoteAction(fd);
      if (!result.success) {
        toast.error(result.message);
        if (result.fieldErrors) {
          for (const [field, messages] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof DeliveryNoteFormValues, { message: messages[0] });
          }
        }
        return;
      }
      toast.success(result.message);
      setSavedNote({
        id: result.data!.id,
        deliveryNumber: values.deliveryNumber,
        date: values.date,
        schoolCode: selectedSchool?.code ?? "",
        schoolName: selectedSchool?.name ?? "",
        director: selectedSchool?.director ?? null,
        phone: selectedSchool?.phone ?? null,
        address: selectedSchool?.address ?? null,
        municipality: selectedSchool?.municipality ?? null,
        regionalDistrict: selectedSchool?.regional_district ?? null,
        serviceType: values.serviceType,
        productDescription: values.productDescription ?? null,
        rationQuantity: values.rationQuantity,
        observations: values.observations ?? null,
      });
      router.refresh();
    });
  }

  if (savedNote) {
    return <SaveSuccessPanel note={savedNote} onCreateAnother={resetForCreateAnother} />;
  }

  const errors = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Datos del conduce</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="date">Fecha *</Label>
              <Input id="date" type="date" {...form.register("date")} />
              {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
              {!errors.date && periodClosed && (
                <p className="flex items-center gap-1.5 text-xs text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  El período de esta fecha está cerrado. Un administrador debe reabrirlo antes de continuar.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>No. Conduce *</Label>
              {mode === "create" && (
                <Tabs value={numberMode} onValueChange={(v) => form.setValue("numberMode", v as "automatic" | "manual")} className="mb-1">
                  <TabsList>
                    <TabsTrigger value="automatic">Automático</TabsTrigger>
                    <TabsTrigger value="manual">Manual</TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
              <div className="flex items-center gap-2">
                <Input
                  {...form.register("deliveryNumber")}
                  readOnly={mode === "create" && numberMode === "automatic"}
                  className="font-mono"
                  placeholder="001"
                />
                {mode === "create" && numberMode === "automatic" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={isFetchingNumber}
                    onClick={refreshAutomaticNumber}
                    title="Actualizar número"
                  >
                    {isFetchingNumber ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  </Button>
                )}
              </div>
              {errors.deliveryNumber && <p className="text-xs text-destructive">{errors.deliveryNumber.message}</p>}
              {duplicateWarning && (
                <p className="flex items-center gap-1.5 text-xs text-warning">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {duplicateWarning}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Código del Centro *</Label>
            <SchoolCombobox value={selectedSchool} onSelect={handleSelectSchool} />
            {errors.schoolId && <p className="text-xs text-destructive">{errors.schoolId.message}</p>}
          </div>

          {selectedSchool && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-md border border-border bg-muted/30 p-4 text-sm sm:grid-cols-2">
              <InfoField label="Centro" value={selectedSchool.name} />
              <InfoField label="Director" value={selectedSchool.director} />
              <InfoField label="Teléfono" value={selectedSchool.phone} />
              <InfoField label="Dirección" value={selectedSchool.address} />
              <InfoField label="Provincia/Municipio" value={selectedSchool.municipality} />
              <InfoField label="Regional/Distrito" value={selectedSchool.regional_district} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rationQuantity">Cantidad de raciones *</Label>
              <Input id="rationQuantity" type="number" min={1} step={1} {...form.register("rationQuantity")} />
              {errors.rationQuantity && <p className="text-xs text-destructive">{errors.rationQuantity.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="serviceType">Tipo de servicio *</Label>
              <Select value={form.watch("serviceType")} onValueChange={(v) => form.setValue("serviceType", v as (typeof SERVICE_TYPES)[number])}>
                <SelectTrigger id="serviceType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SERVICE_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {menus.length > 0 && (
            <div className="space-y-1.5">
              <Label>Usar un menú guardado (opcional)</Label>
              <Select onValueChange={handleSelectMenu}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar menú..." />
                </SelectTrigger>
                <SelectContent>
                  {menus.map((menu) => (
                    <SelectItem key={menu.id} value={menu.id}>
                      {menu.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="productDescription">Descripción del producto</Label>
            <Textarea id="productDescription" rows={3} {...form.register("productDescription")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="observations">Observaciones</Label>
            <Textarea id="observations" rows={2} {...form.register("observations")} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending || periodClosed}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Guardar Conduce
        </Button>
      </div>
    </form>
  );
}

function InfoField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="truncate">{value || "-"}</p>
    </div>
  );
}

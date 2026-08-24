"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateRangePresets } from "@/components/shared/date-range-presets";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

export function DeliveryNotesFiltersBar() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("query") ?? "");
  const debouncedQuery = useDebouncedValue(query);

  const [showMore, setShowMore] = useState(false);
  const [dateFrom, setDateFrom] = useState(searchParams.get("dateFrom") ?? "");
  const [dateTo, setDateTo] = useState(searchParams.get("dateTo") ?? "");
  const [code, setCode] = useState(searchParams.get("code") ?? "");
  const [schoolName, setSchoolName] = useState(searchParams.get("schoolName") ?? "");
  const [deliveryNumber, setDeliveryNumber] = useState(searchParams.get("deliveryNumber") ?? "");
  const [status, setStatus] = useState(searchParams.get("status") ?? "active");

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (debouncedQuery) {
      params.set("query", debouncedQuery);
    } else {
      params.delete("query");
    }
    params.set("page", "1");
    router.push(`?${params.toString()}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  function applyFilters() {
    const params = new URLSearchParams(searchParams.toString());
    const set = (key: string, value: string) => (value ? params.set(key, value) : params.delete(key));
    set("dateFrom", dateFrom);
    set("dateTo", dateTo);
    set("code", code);
    set("schoolName", schoolName);
    set("deliveryNumber", deliveryNumber);
    set("status", status);
    params.set("page", "1");
    router.push(`?${params.toString()}`);
  }

  function clearFilters() {
    setQuery("");
    setDateFrom("");
    setDateTo("");
    setCode("");
    setSchoolName("");
    setDeliveryNumber("");
    setStatus("active");
    router.push("?status=active&page=1");
  }

  function applyPreset(range: { from: string; to: string }) {
    setDateFrom(range.from);
    setDateTo(range.to);
    const params = new URLSearchParams(searchParams.toString());
    params.set("dateFrom", range.from);
    params.set("dateTo", range.to);
    params.set("page", "1");
    router.push(`?${params.toString()}`);
  }

  const hasActiveFilters = Boolean(query || dateFrom || dateTo || code || schoolName || deliveryNumber || status !== "active");

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar conduce, centro o código..."
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button type="button" variant="outline" onClick={() => setShowMore((v) => !v)}>
          <SlidersHorizontal className="h-4 w-4" />
          Filtros
        </Button>
        {hasActiveFilters && (
          <Button type="button" variant="ghost" onClick={clearFilters}>
            <X className="h-4 w-4" />
            Limpiar filtros
          </Button>
        )}
      </div>

      <DateRangePresets onSelect={applyPreset} />

      {showMore && (
        <div className="grid grid-cols-1 gap-3 rounded-md border border-border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1">
            <Label className="text-xs">Fecha desde</Label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Fecha hasta</Label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Código</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="04600" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Centro</Label>
            <Input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="Nombre del centro" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">No. Conduce</Label>
            <Input value={deliveryNumber} onChange={(e) => setDeliveryNumber(e.target.value)} placeholder="001" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Estado</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Activos</SelectItem>
                <SelectItem value="cancelled">Anulados</SelectItem>
                <SelectItem value="all">Todos</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-6">
            <Button type="button" onClick={applyFilters}>
              <Search className="h-4 w-4" />
              Buscar
            </Button>
            <Button type="button" variant="outline" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

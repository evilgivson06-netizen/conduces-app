"use client";

import { Button } from "@/components/ui/button";
import { BUSINESS_TIMEZONE } from "@/lib/constants";
import { todayIsoInTimezone } from "@/lib/utils";

export interface DateRange {
  from: string;
  to: string;
}

function subDays(iso: string, days: number): string {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

export function buildPresets(): Record<string, DateRange> {
  const today = todayIsoInTimezone(BUSINESS_TIMEZONE);
  const [y = 0, m = 1] = today.split("-").map(Number);
  const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
  const prevMonthDate = new Date(Date.UTC(y, m - 2, 1));
  const prevMonthStart = prevMonthDate.toISOString().slice(0, 10);
  const prevMonthEnd = subDays(monthStart, 1);
  const dayOfWeek = new Date(`${today}T12:00:00Z`).getUTCDay();
  const weekStart = subDays(today, (dayOfWeek + 6) % 7);

  return {
    hoy: { from: today, to: today },
    ayer: { from: subDays(today, 1), to: subDays(today, 1) },
    semana: { from: weekStart, to: today },
    mes: { from: monthStart, to: today },
    mesAnterior: { from: prevMonthStart, to: prevMonthEnd },
  };
}

export function DateRangePresets({ onSelect }: { onSelect: (range: DateRange) => void }) {
  const presets = buildPresets();

  const buttons: { key: keyof typeof presets; label: string }[] = [
    { key: "hoy", label: "Hoy" },
    { key: "ayer", label: "Ayer" },
    { key: "semana", label: "Esta semana" },
    { key: "mes", label: "Este mes" },
    { key: "mesAnterior", label: "Mes anterior" },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {buttons.map((btn) => (
        <Button key={btn.key} type="button" variant="outline" size="sm" onClick={() => onSelect(presets[btn.key]!)}>
          {btn.label}
        </Button>
      ))}
    </div>
  );
}

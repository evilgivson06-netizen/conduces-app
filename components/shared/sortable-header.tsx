"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Encabezado de columna clicable que ordena la tabla vía parámetros de URL (server-side). */
export function SortableHeader({ label, sortKey, className }: { label: string; sortKey: string; className?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentSortBy = searchParams.get("sortBy");
  const currentSortDir = searchParams.get("sortDir") ?? "asc";
  const isActive = currentSortBy === sortKey;

  function toggleSort() {
    const params = new URLSearchParams(searchParams.toString());
    const nextDir = isActive && currentSortDir === "asc" ? "desc" : "asc";
    params.set("sortBy", sortKey);
    params.set("sortDir", nextDir);
    params.set("page", "1");
    router.push(`?${params.toString()}`);
  }

  const Icon = isActive ? (currentSortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;

  return (
    <button
      type="button"
      onClick={toggleSort}
      className={cn(
        "flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground",
        isActive && "text-foreground",
        className,
      )}
    >
      {label}
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, ChevronsUpDown, Loader2, School as SchoolIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { searchSchoolsAction } from "@/actions/schools.actions";
import type { SchoolSearchResult } from "@/types";

interface SchoolComboboxProps {
  value: SchoolSearchResult | null;
  onSelect: (school: SchoolSearchResult) => void;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Selector inteligente de centro escolar: escribe o selecciona por código,
 * nombre o director; al elegir uno, el llamador recibe todos sus datos para
 * autocompletar el resto del formulario.
 */
export function SchoolCombobox({ value, onSelect, placeholder, disabled }: SchoolComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [results, setResults] = useState<SchoolSearchResult[]>([]);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    startTransition(async () => {
      const data = await searchSchoolsAction(debouncedSearch);
      setResults(data);
    });
  }, [debouncedSearch, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className="flex min-w-0 items-center gap-2">
            <SchoolIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
            {value ? (
              <span className="truncate">
                <span className="font-mono">{value.code}</span> — {value.name}
              </span>
            ) : (
              <span className="text-muted-foreground">{placeholder ?? "Escriba o seleccione el código del centro"}</span>
            )}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Buscar por código, nombre o director..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {isPending && (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Buscando...
              </div>
            )}
            {!isPending && results.length === 0 && (
              <CommandEmpty>
                {search ? "No se encontraron centros con ese criterio." : "Escriba para buscar un centro."}
              </CommandEmpty>
            )}
            <CommandGroup>
              {results.map((school) => (
                <CommandItem
                  key={school.id}
                  value={school.id}
                  onSelect={() => {
                    onSelect(school);
                    setOpen(false);
                  }}
                >
                  <Check className={cn("mr-2 h-4 w-4", value?.id === school.id ? "opacity-100" : "opacity-0")} />
                  <div className="min-w-0">
                    <p className="truncate">
                      <span className="font-mono">{school.code}</span> — {school.name}
                    </p>
                    {school.director && <p className="truncate text-xs text-muted-foreground">{school.director}</p>}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

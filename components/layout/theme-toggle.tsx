"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const isDark = theme === "dark";

  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor="dark-mode-toggle" className="flex items-center gap-2 text-sm font-normal">
        {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        Modo oscuro
      </Label>
      <Switch id="dark-mode-toggle" checked={isDark} onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")} />
    </div>
  );
}

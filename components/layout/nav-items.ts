import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, FilePlus2, FileText, School, BarChart3, Settings } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/conduces/nuevo", label: "Nuevo Conduce", icon: FilePlus2 },
  { href: "/conduces", label: "Conduces", icon: FileText },
  { href: "/centros", label: "Centros Escolares", icon: School },
  { href: "/reportes", label: "Reportes", icon: BarChart3 },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];

"use client";

import * as React from "react";
import Link from "next/link";
import { ClipboardList, Menu } from "lucide-react";
import { SidebarNav } from "./sidebar-nav";
import { UserMenu } from "./user-menu";
import { ThemeToggle } from "./theme-toggle";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { APP_NAME } from "@/lib/constants";
import type { Role } from "@/lib/constants";

interface AppShellProps {
  fullName: string | null;
  email: string | null;
  role: Role;
  children: React.ReactNode;
}

export function AppShell({ fullName, email, role, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="app-shell min-h-screen bg-background">
      {/* Sidebar de escritorio */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ClipboardList className="h-4 w-4" />
          </div>
          <span className="truncate text-sm font-semibold">{APP_NAME}</span>
        </div>
        <SidebarNav />
        <div className="border-t border-border p-3">
          <div className="mb-3">
            <ThemeToggle />
          </div>
          <Separator className="mb-3" />
          <UserMenu fullName={fullName} email={email} role={role} />
        </div>
      </aside>

      {/* Barra superior móvil */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-card px-4 lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Abrir menú">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex flex-col">
            <div className="flex h-14 items-center gap-2 border-b border-border px-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <ClipboardList className="h-4 w-4" />
              </div>
              <span className="truncate text-sm font-semibold">{APP_NAME}</span>
            </div>
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
            <div className="border-t border-border p-3">
              <div className="mb-3">
                <ThemeToggle />
              </div>
              <Separator className="mb-3" />
              <UserMenu fullName={fullName} email={email} role={role} />
            </div>
          </SheetContent>
        </Sheet>
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="text-sm font-semibold">{APP_NAME}</span>
        </Link>
      </header>

      <main className="app-shell-main lg:pl-64">
        <div className="app-shell-content mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}

"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompanySettingsForm } from "./company-settings-form";
import { NumberingForm } from "./numbering-form";
import { MenusManager } from "./menus-manager";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AuditLogTable } from "./audit-log-table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { CompanySettings, Menu } from "@/types";
import type { AuditLogWithUser } from "@/services/audit-log.service";

export function ConfiguracionTabs({
  isAdmin,
  companySettings,
  nextNumberPreview,
  menus,
  auditLogs,
}: {
  isAdmin: boolean;
  companySettings: CompanySettings;
  nextNumberPreview: string | null;
  menus: Menu[];
  auditLogs: AuditLogWithUser[] | null;
}) {
  return (
    <Tabs defaultValue="empresa">
      <TabsList>
        <TabsTrigger value="empresa">Empresa</TabsTrigger>
        <TabsTrigger value="numeracion">Numeración</TabsTrigger>
        <TabsTrigger value="menus">Menús</TabsTrigger>
        <TabsTrigger value="preferencias">Preferencias</TabsTrigger>
        {isAdmin && <TabsTrigger value="actividad">Actividad</TabsTrigger>}
      </TabsList>

      <TabsContent value="empresa">
        <CompanySettingsForm settings={companySettings} readOnly={!isAdmin} />
      </TabsContent>

      <TabsContent value="numeracion">
        <NumberingForm currentPreview={nextNumberPreview} readOnly={!isAdmin} />
      </TabsContent>

      <TabsContent value="menus">
        <MenusManager menus={menus} readOnly={!isAdmin} />
      </TabsContent>

      <TabsContent value="preferencias">
        <Card>
          <CardHeader>
            <CardTitle>Preferencias</CardTitle>
            <CardDescription>Configuración de apariencia para este dispositivo.</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeToggle />
          </CardContent>
        </Card>
      </TabsContent>

      {isAdmin && (
        <TabsContent value="actividad">
          <AuditLogTable logs={auditLogs ?? []} />
        </TabsContent>
      )}
    </Tabs>
  );
}

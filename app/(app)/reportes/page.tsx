import Link from "next/link";
import { FileBarChart, School, CalendarRange, ArrowRight, Lock, History } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const REPORTS = [
  {
    href: "/reportes/general",
    icon: FileBarChart,
    title: "Relación General",
    description: "Todos los conduces de un periodo, con totales de conduces, centros y raciones.",
  },
  {
    href: "/reportes/por-centro",
    icon: School,
    title: "Reporte por Centro",
    description: "Entregas y raciones recibidas por un centro escolar específico.",
  },
  {
    href: "/reportes/mensual",
    icon: CalendarRange,
    title: "Resumen Mensual",
    description: "Vista rápida de totales del mes, promedio diario y desglose por centro (solo consulta).",
  },
  {
    href: "/reportes/cierre-mensual",
    icon: Lock,
    title: "Cierre Mensual",
    description: "Revisión completa del mes, comparación con el período anterior y cierre/reapertura contable.",
  },
  {
    href: "/reportes/historial-cierres",
    icon: History,
    title: "Historial de Cierres",
    description: "Todos los períodos contables cerrados o abiertos, con acceso rápido a cada uno.",
  },
];

export default function ReportesPage() {
  return (
    <div>
      <PageHeader title="Reportes" description="Consulta consolidada de la operación" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((report) => {
          const Icon = report.icon;
          return (
            <Link key={report.href} href={report.href}>
              <Card className="h-full transition-colors hover:border-primary/40 hover:bg-accent/40">
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="flex items-center justify-between">
                    {report.title}
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </CardTitle>
                  <CardDescription>{report.description}</CardDescription>
                </CardHeader>
                <CardContent />
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

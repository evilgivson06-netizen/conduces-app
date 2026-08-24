import { Badge } from "@/components/ui/badge";
import type { MonthlyClosingStatus } from "@/types";

export function PeriodStatusBadge({ status }: { status: MonthlyClosingStatus }) {
  return <Badge variant={status === "closed" ? "destructive" : "success"}>{status === "closed" ? "CERRADO" : "ABIERTO"}</Badge>;
}

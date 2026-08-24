import { Badge } from "@/components/ui/badge";
import { DELIVERY_STATUS_LABELS, type DeliveryStatus } from "@/lib/constants";

export function StatusBadge({ status }: { status: DeliveryStatus }) {
  return (
    <Badge variant={status === "active" ? "success" : "destructive"}>
      {DELIVERY_STATUS_LABELS[status]}
    </Badge>
  );
}

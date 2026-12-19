import { Layers, Monitor, Server } from "lucide-react";
import {
  REQUEST_TYPE_LABELS,
  type RequestType,
} from "../_helpers/request-type";

const REQUEST_TYPE_ICONS = {
  frontend: Monitor,
  backend: Server,
  both: Layers,
};

type RequestTypeChipProps = {
  requestType: RequestType;
};

export function RequestTypeChip({ requestType }: RequestTypeChipProps) {
  const Icon = REQUEST_TYPE_ICONS[requestType];
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded border border-border bg-background px-1.5 py-px text-[11px] font-medium text-muted-foreground"
      title="Request type"
    >
      <Icon className="size-3" aria-hidden />
      {REQUEST_TYPE_LABELS[requestType]}
    </span>
  );
}

import { Layers, Monitor, Server } from "lucide-react";
import {
  REQUEST_TYPE_LABELS,
  type RequestType,
} from "../_helpers/request-type";
import { FeedbackChip } from "./feedback-chip";

export const REQUEST_TYPE_ICONS = {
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
    <FeedbackChip title="Request type">
      <Icon aria-hidden />
      {REQUEST_TYPE_LABELS[requestType]}
    </FeedbackChip>
  );
}

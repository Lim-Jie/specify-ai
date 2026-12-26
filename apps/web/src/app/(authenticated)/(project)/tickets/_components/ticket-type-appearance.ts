import { readRequestType, REQUEST_TYPE_LABELS } from "@/app/_domains/feedback";
import { REQUEST_TYPE_ICONS } from "@/app/_domains/feedback/_components/request-type-chip";
import { MessageSquare } from "lucide-react";
import type { TICKET_TYPES } from "../_services/list-tickets.schema";

/** The icon and the label of a request type, or of a ticket without one. */
export function getTicketTypeAppearance(
  type: (typeof TICKET_TYPES)[number] | null,
) {
  const requestType = readRequestType(type);
  if (!requestType) return { icon: MessageSquare, label: "Not classified" };
  return {
    icon: REQUEST_TYPE_ICONS[requestType],
    label: REQUEST_TYPE_LABELS[requestType],
  };
}

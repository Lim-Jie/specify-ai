"use client";

import { FeedbackStatusEnum } from "@/app/_domains/feedback";
import { getFeedbackStatusAppearance } from "@/app/_domains/feedback/_components/feedback-status-appearance";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { Button } from "@workspace/ui/components/button";
import { X } from "lucide-react";
import { AssigneeName } from "../../inbox/_features/feedback-panel/assignee-options.client";
import { useOrgMembers } from "../../inbox/_features/feedback-panel/use-org-members";
import { getTicketTypeAppearance } from "../_components/ticket-type-appearance";
import { TICKET_TYPES, UNASSIGNED } from "../_services/list-tickets.schema";
import { TicketFilterMenu } from "./ticket-filter-menu.client";
import { TicketSearch } from "./ticket-search.client";
import type { TicketsView } from "./use-tickets-view";

const STATUS_OPTIONS = FeedbackStatusEnum.options.map((status) => {
  const { icon: StatusIcon, iconClassName } =
    getFeedbackStatusAppearance(status);
  const label = getFeedbackStatusLabel(status);
  return {
    value: status,
    label,
    content: (
      <>
        <StatusIcon className={iconClassName} />
        {label}
      </>
    ),
  };
});

const TYPE_OPTIONS = TICKET_TYPES.map((type) => {
  const { icon: TypeIcon, label } = getTicketTypeAppearance(type);
  return {
    value: type,
    label,
    content: (
      <>
        <TypeIcon />
        {label}
      </>
    ),
  };
});

type TicketsToolbarProps = Pick<
  TicketsView,
  "view" | "setView" | "isFiltered" | "clearFilters"
>;

export function TicketsToolbar({
  view,
  setView,
  isFiltered,
  clearFilters,
}: TicketsToolbarProps) {
  const { members } = useOrgMembers();
  const assigneeOptions = [
    { value: UNASSIGNED, label: "Unassigned", content: "Unassigned" },
    ...members.map((member) => ({
      value: member.id,
      label: member.name ?? "Unknown",
      content: <AssigneeName assignee={member} />,
    })),
  ];

  return (
    <div
      role="search"
      aria-label="Tickets"
      className="flex shrink-0 flex-wrap items-center gap-2"
    >
      <TicketSearch
        value={view.q}
        onChange={(q) =>
          void setView(
            { q, page: null },
            // One step back undoes a search, not each pause in typing it.
            { history: view.q && q ? "replace" : "push" },
          )
        }
      />
      <TicketFilterMenu
        label="Status"
        options={STATUS_OPTIONS}
        values={view.status}
        onChange={(status) => void setView({ status, page: null })}
      />
      <TicketFilterMenu
        label="Type"
        options={TYPE_OPTIONS}
        values={view.type}
        onChange={(type) => void setView({ type, page: null })}
      />
      <TicketFilterMenu
        label="Assignee"
        options={assigneeOptions}
        values={view.assignee}
        onChange={(assignee) => void setView({ assignee, page: null })}
      />
      {isFiltered && (
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          <X />
          Clear filters
        </Button>
      )}
    </div>
  );
}

"use client";

import type { FeedbackStatus } from "@/app/_domains/feedback";
import {
  FeedbackPhaseName,
  FeedbackStatusName,
} from "@/app/_domains/feedback/_components/feedback-status-name";
import {
  getFeedbackPhaseLabel,
  PHASE_GROUPS,
} from "@/app/_domains/feedback/_helpers/feedback-phase";
import { getFeedbackStatusLabel } from "@/app/_domains/feedback/_helpers/feedback-status-label";
import { Button } from "@workspace/ui/components/button";
import { X } from "lucide-react";
import { AssigneeName } from "../../inbox/_features/feedback-panel/assignee-options.client";
import { useOrgMembers } from "../../inbox/_features/feedback-panel/use-org-members";
import { getTicketTypeAppearance } from "../_components/ticket-type-appearance";
import { TICKET_TYPES, UNASSIGNED } from "../_services/list-tickets.schema";
import {
  TicketFilterMenu,
  type TicketFilterMenuOption,
} from "./ticket-filter-menu.client";
import { TicketReporterFilter } from "./ticket-reporter-filter.client";
import { TicketSearch } from "./ticket-search.client";
import type { TicketsView } from "./use-tickets-view";

const STATUS_OPTIONS: TicketFilterMenuOption<FeedbackStatus>[] = [
  ...PHASE_GROUPS.flatMap(({ phase, statuses, isDivided }) => [
    {
      label: getFeedbackPhaseLabel(phase),
      values: statuses,
      content: <FeedbackPhaseName phase={phase} iconClassName="size-4" />,
    },
    ...(isDivided
      ? statuses.map((status) => ({
          ...getStatusOption(status),
          isIndented: true,
        }))
      : []),
  ]),
  // No phase, so it stands apart.
  { ...getStatusOption("closed"), isAfterSeparator: true },
];

function getStatusOption(
  status: FeedbackStatus,
): TicketFilterMenuOption<FeedbackStatus> {
  return {
    label: getFeedbackStatusLabel(status),
    values: [status],
    content: <FeedbackStatusName status={status} iconClassName="size-4" />,
  };
}

const TYPE_OPTIONS = TICKET_TYPES.map((type) => {
  const { icon: TypeIcon, label } = getTicketTypeAppearance(type);
  return {
    values: [type],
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
> & {
  projectId: string;
};

export function TicketsToolbar({
  projectId,
  view,
  setView,
  isFiltered,
  clearFilters,
}: TicketsToolbarProps) {
  const { members } = useOrgMembers();
  const assigneeOptions = [
    { values: [UNASSIGNED], label: "Unassigned", content: "Unassigned" },
    ...members.map((member) => ({
      values: [member.id],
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
      <TicketReporterFilter
        projectId={projectId}
        values={view.reporter}
        onChange={(reporter) => void setView({ reporter, page: null })}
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

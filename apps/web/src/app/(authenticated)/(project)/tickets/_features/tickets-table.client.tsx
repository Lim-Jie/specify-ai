"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import { TicketId } from "@/app/_domains/feedback/_components/ticket-id";
import { ReviewerAvatar } from "@/app/_domains/project/_components/reviewer-avatar.client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { MouseEvent } from "react";
import { FeedbackTitleText } from "../../inbox/_components/feedback-title-text";
import { StatusSelect } from "../../inbox/_features/feedback-panel/status-select.client";
import { getTicketTypeAppearance } from "../_components/ticket-type-appearance";
import type { ListTicketsOutput } from "../_services/list-tickets";
import type { ListTicketsInput } from "../_services/list-tickets.schema";
import { TicketAssigneeSelect } from "./ticket-assignee-select.client";

type TicketSort = ListTicketsInput["sort"];

const COLUMNS: { label: string; sort: TicketSort | null }[] = [
  { label: "Type", sort: "type" },
  { label: "Key", sort: "key" },
  { label: "Summary", sort: null },
  { label: "Status", sort: "status" },
  { label: "Assignee", sort: "assignee" },
  { label: "Reporter", sort: "reporter" },
  { label: "Created", sort: "created" },
  { label: "Updated", sort: "updated" },
];

/** The id of the link that opens a ticket, where the focus goes back to. */
export function getTicketLinkId(feedbackId: string) {
  return `ticket-${feedbackId}`;
}

type TicketsTableProps = {
  tickets: ListTicketsOutput["tickets"];
  sort: TicketSort;
  order: ListTicketsInput["order"];
  onSort: (sort: TicketSort) => void;
  openTicketId: string | null;
  getTicketHref: (feedbackId: string) => Route;
  onOpen: (feedbackId: string) => void;
  /** The rows of the last view stand in until the asked ones are read. */
  isUpdating: boolean;
};

export function TicketsTable({
  tickets,
  sort,
  order,
  onSort,
  openTicketId,
  getTicketHref,
  onOpen,
  isUpdating,
}: TicketsTableProps) {
  return (
    <div
      aria-busy={isUpdating}
      // The table scrolls in its own container, which has to be the one that
      // is cut short for the header row to stick to its top.
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card transition-opacity *:data-[slot=table-container]:overflow-y-auto",
        isUpdating && "opacity-60",
      )}
    >
      <Table>
        {/* Each head draws the line below it. */}
        <TableHeader className="[&_tr]:border-b-0">
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map((column) => (
              <SortableHead
                key={column.label}
                {...column}
                order={column.sort === sort ? order : null}
                onSort={onSort}
              />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {tickets.map((ticket) => (
            <TicketRow
              key={ticket.id}
              ticket={ticket}
              isOpen={ticket.id === openTicketId}
              href={getTicketHref(ticket.id)}
              onOpen={() => onOpen(ticket.id)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const SORT_APPEARANCE = {
  asc: { icon: ArrowUp, ariaSort: "ascending" },
  desc: { icon: ArrowDown, ariaSort: "descending" },
} as const;

type SortableHeadProps = {
  label: string;
  sort: TicketSort | null;
  /** Null when the table is sorted by another column. */
  order: ListTicketsInput["order"] | null;
  onSort: (sort: TicketSort) => void;
};

function SortableHead({ label, sort, order, onSort }: SortableHeadProps) {
  const { icon: SortIcon, ariaSort } = order
    ? SORT_APPEARANCE[order]
    : { icon: ArrowUpDown, ariaSort: undefined };

  return (
    <TableHead
      aria-sort={ariaSort}
      // A border does not stick with its cell, a shadow does.
      className="sticky top-0 z-10 bg-card px-2 shadow-[inset_0_-1px_0_var(--border)] first:pl-5 last:pr-5"
    >
      {sort ? (
        <button
          type="button"
          onClick={() => onSort(sort)}
          className={cn(
            "group/sort -mx-1 flex cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            order && "text-foreground",
          )}
        >
          {label}
          <SortIcon
            aria-hidden
            className={cn(
              "size-3.5",
              !order &&
                "opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60",
            )}
          />
        </button>
      ) : (
        label
      )}
    </TableHead>
  );
}

type TicketRowProps = {
  ticket: ListTicketsOutput["tickets"][number];
  isOpen: boolean;
  href: Route;
  onOpen: () => void;
};

function TicketRow({ ticket, isOpen, href, onOpen }: TicketRowProps) {
  const { icon: TypeIcon, label: typeLabel } = getTicketTypeAppearance(
    ticket.requestType,
  );

  return (
    <TableRow
      data-state={isOpen ? "selected" : undefined}
      className="cursor-pointer *:px-2 *:py-1 *:first:pl-5 *:last:pr-5"
      onClick={onOpen}
    >
      <TableCell title={typeLabel}>
        <TypeIcon aria-hidden className="size-4 text-muted-foreground" />
        <span className="sr-only">{typeLabel}</span>
      </TableCell>
      <TableCell>
        <Link
          id={getTicketLinkId(ticket.id)}
          href={href}
          // Each one is this same page, so there is nothing to fetch ahead.
          prefetch={false}
          onClick={(event) => {
            event.stopPropagation();
            // A new tab or window is left to the browser.
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            onOpen();
          }}
          className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <TicketId ticketId={ticket.ticketId} />
        </Link>
      </TableCell>
      {/* A max width of zero lets a long summary truncate. */}
      <TableCell className="w-full max-w-0 min-w-56" title={ticket.comment}>
        <FeedbackTitleText
          titleOnly
          className="truncate font-medium"
          text={ticket.comment}
          source={ticket.titleSource}
        />
      </TableCell>
      {/* Status and Updated have room for their longest text, so a change in a
          row never moves the columns. */}
      <TableCell className="min-w-42" onClick={stopPropagation}>
        <StatusSelect
          feedbackId={ticket.id}
          value={ticket.status}
          look="quiet"
        />
      </TableCell>
      <TableCell onClick={stopPropagation}>
        <TicketAssigneeSelect
          feedbackId={ticket.id}
          ticketId={ticket.ticketId}
          assignee={ticket.assignee}
        />
      </TableCell>
      <TableCell>
        <div className="flex max-w-36 items-center gap-2 text-sm text-muted-foreground">
          <ReviewerAvatar reviewer={ticket.reviewer} size={20} />
          <span className="truncate">{ticket.reviewer.name}</span>
        </div>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        <RelativeTime date={ticket.createdAt} />
      </TableCell>
      <TableCell className="min-w-32 text-sm text-muted-foreground">
        <RelativeTime date={ticket.updatedAt} />
      </TableCell>
    </TableRow>
  );
}

// The controls of a row, and the menus they open, do not open the ticket.
function stopPropagation(event: MouseEvent) {
  event.stopPropagation();
}

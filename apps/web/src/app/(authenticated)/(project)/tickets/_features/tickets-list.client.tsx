"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { AlertCircle, SearchX, Ticket } from "lucide-react";
import { useEffect, useRef } from "react";
import { getNextTicketSort } from "../_helpers/get-next-ticket-sort";
import { TicketDetail } from "./ticket-detail.client";
import { TicketsPagination } from "./tickets-pagination.client";
import { TicketsSkeleton } from "./tickets-skeleton";
import { getTicketLinkId, TicketsTable } from "./tickets-table.client";
import { TicketsToolbar } from "./tickets-toolbar.client";
import { useTicketsView } from "./use-tickets-view";

type TicketsListProps = {
  projectId: string;
};

export function TicketsList({ projectId }: TicketsListProps) {
  const trpc = useTRPC();
  const ticketsView = useTicketsView();
  const { view, setView, isFiltered, clearFilters, getTicketHref } =
    ticketsView;
  const { sort, order, feedbackId } = view;

  const ticketsQuery = useQuery(
    trpc.authenticated.projects.feedback.listTickets.queryOptions(
      {
        projectId,
        page: Math.max(1, view.page),
        search: view.q.trim(),
        statuses: view.status,
        reporters: view.reporter,
        types: view.type,
        assignees: view.assignee,
        sort,
        order,
      },
      { placeholderData: keepPreviousData },
    ),
  );

  // The detail view gives the focus back to nothing, so the row takes it.
  const openedId = useRef(feedbackId);
  useEffect(() => {
    if (feedbackId === null && openedId.current !== null) {
      document
        .getElementById(getTicketLinkId(openedId.current))
        ?.focus({ preventScroll: true });
    }
    openedId.current = feedbackId;
  }, [feedbackId]);

  return (
    // As tall as the window under the header, so the rows scroll under theirs.
    <div className="flex h-[calc(100svh-5rem)] min-h-96 flex-col gap-3">
      <TicketsToolbar projectId={projectId} {...ticketsView} />

      {feedbackId !== null && (
        <TicketDetail
          projectId={projectId}
          feedbackId={feedbackId}
          onClose={() => void setView({ feedbackId: null })}
        />
      )}

      {matchQueryStatus(ticketsQuery, {
        Loading: <TicketsSkeleton />,
        Errored: (error) => (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <AlertCircle />
              </EmptyMedia>
              <EmptyTitle>Failed to load tickets</EmptyTitle>
              <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void ticketsQuery.refetch()}
              >
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        ),
        dataKey: "tickets",
        Empty: isFiltered ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX />
              </EmptyMedia>
              <EmptyTitle>No matching tickets</EmptyTitle>
              <EmptyDescription>
                No ticket fits this search and these filters.
                {view.status.length === 0 &&
                  " To look among archived ones, choose Archived under Status."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Ticket />
              </EmptyMedia>
              <EmptyTitle>No tickets yet</EmptyTitle>
              <EmptyDescription>
                Each comment on your site and videos becomes a ticket here.
                Filter by Archived to see archived ones.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
        Success: ({ data }) => (
          <>
            <TicketsTable
              // Another page starts at its first row.
              key={data.page}
              tickets={data.tickets}
              sort={sort}
              order={order}
              onSort={(next) =>
                void setView({
                  ...getNextTicketSort({ sort, order }, next),
                  page: null,
                })
              }
              openTicketId={feedbackId}
              getTicketHref={getTicketHref}
              onOpen={(id) => void setView({ feedbackId: id })}
              isUpdating={ticketsQuery.isPlaceholderData}
            />
            <TicketsPagination
              page={data.page}
              pageCount={data.pageCount}
              pageSize={data.pageSize}
              totalCount={data.totalCount}
              onPageChange={(page) => void setView({ page })}
            />
          </>
        ),
      })}
    </div>
  );
}

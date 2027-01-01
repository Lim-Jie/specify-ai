"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { FeedbackDetailPanel } from "../../inbox/_features/feedback-panel/feedback-detail-panel.client";

type TicketDetailProps = {
  projectId: string;
  feedbackId: string;
  onClose: () => void;
};

/**
 * The detail view of one ticket. It reads the ticket on its own, so it stays
 * open when a change in it takes the ticket off the page behind.
 */
export function TicketDetail({
  projectId,
  feedbackId,
  onClose,
}: TicketDetailProps) {
  const trpc = useTRPC();
  // The list the detail view's own controls refresh, narrowed to this ticket.
  const ticketQuery = useQuery(
    trpc.authenticated.projects.feedback.list.queryOptions({
      projectId,
      feedbackId,
    }),
  );

  return matchQueryStatus(ticketQuery, {
    // The row behind is marked at once, and the view slides in when it is read.
    Loading: <></>,
    Errored: (error) => (
      <p role="alert" className="text-base text-destructive">
        Failed to open the ticket. {getErrorMessage(error)}
      </p>
    ),
    Empty: (
      <p role="alert" className="text-base text-muted-foreground">
        This ticket is not in this project. It may have been deleted.
      </p>
    ),
    Success: ({ data }) => (
      <FeedbackDetailPanel
        feedback={data[0] ?? null}
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        projectId={projectId}
      />
    ),
  });
}

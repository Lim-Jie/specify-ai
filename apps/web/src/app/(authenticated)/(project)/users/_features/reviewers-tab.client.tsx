"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";

import { CreateReviewerDialog } from "./create/create-reviewer-dialog.client";
import { ReviewerCard } from "./reviewer-card.client";

type ReviewersTabProps = {
  project: { id: string; siteUrl: string };
};

const SKELETON_CARDS = 3;

export function ReviewersTab({ project }: ReviewersTabProps) {
  const trpc = useTRPC();

  const reviewersQuery = useQuery(
    trpc.authenticated.projects.reviewer.list.queryOptions({
      projectId: project.id,
    }),
  );

  return matchQueryStatus(reviewersQuery, {
    Loading: <ReviewersSkeleton />,
    Errored: (error) => (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Failed to load users</EmptyTitle>
          <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
    Empty: (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No users yet</EmptyTitle>
          <EmptyDescription>
            Add your first client to start collecting feedback.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <CreateReviewerDialog projectId={project.id} />
        </EmptyContent>
      </Empty>
    ),
    Success: ({ data: reviewers }) => (
      <ReviewerGrid>
        {reviewers.map((reviewer) => (
          <ReviewerCard
            key={reviewer.id}
            reviewer={reviewer}
            siteUrl={project.siteUrl}
          />
        ))}
      </ReviewerGrid>
    ),
  });
}

export function ReviewersSkeleton() {
  return (
    <ReviewerGrid>
      {Array.from({ length: SKELETON_CARDS }).map((_, index) => (
        <Skeleton key={index} className="h-55 w-full rounded-xl" />
      ))}
    </ReviewerGrid>
  );
}

type ReviewerGridProps = {
  children: React.ReactNode;
};

function ReviewerGrid({ children }: ReviewerGridProps) {
  return (
    // As many as fit beside the conversations without cutting a figure's name.
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(18.75rem,100%),1fr))] gap-5">
      {children}
    </div>
  );
}

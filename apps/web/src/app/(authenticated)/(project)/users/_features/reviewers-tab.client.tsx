"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AlertCircle, Users } from "lucide-react";
import * as React from "react";

import { CreateReviewerDialog } from "./create/create-reviewer-dialog.client";
import { NewShareUrlBanner } from "./new-share-url-banner.client";
import { ReviewerCard } from "./reviewer-card.client";

type ReviewersTabProps = {
  projectId: string;
};

const SKELETON_CARDS = 3;

export function ReviewersTab({ projectId }: ReviewersTabProps) {
  const trpc = useTRPC();
  const [newShareUrl, setNewShareUrl] = React.useState<string | null>(null);

  const reviewersQuery = useQuery(
    trpc.authenticated.projects.reviewer.list.queryOptions({ projectId }),
  );

  return (
    <div className="flex flex-col gap-6">
      {newShareUrl && <NewShareUrlBanner shareUrl={newShareUrl} />}

      {matchQueryStatus(reviewersQuery, {
        Loading: (
          <ReviewerGrid>
            {Array.from({ length: SKELETON_CARDS }).map((_, index) => (
              <Skeleton key={index} className="h-36 w-full rounded-xl" />
            ))}
          </ReviewerGrid>
        ),
        Errored: (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <AlertCircle />
              </EmptyMedia>
              <EmptyTitle>Failed to load users</EmptyTitle>
              <EmptyDescription>
                Something went wrong. Please try again later.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
        Empty: (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>No users yet</EmptyTitle>
              <EmptyDescription>
                Add your first client to start collecting feedback.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <CreateReviewerDialog
                projectId={projectId}
                onCreated={setNewShareUrl}
              />
            </EmptyContent>
          </Empty>
        ),
        Success: ({ data: reviewers }) => (
          <>
            <div className="flex justify-end">
              <CreateReviewerDialog
                projectId={projectId}
                onCreated={setNewShareUrl}
              />
            </div>
            <ReviewerGrid>
              {reviewers.map((reviewer) => (
                <ReviewerCard key={reviewer.id} reviewer={reviewer} />
              ))}
            </ReviewerGrid>
          </>
        ),
      })}
    </div>
  );
}

type ReviewerGridProps = {
  children: React.ReactNode;
};

function ReviewerGrid({ children }: ReviewerGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {children}
    </div>
  );
}

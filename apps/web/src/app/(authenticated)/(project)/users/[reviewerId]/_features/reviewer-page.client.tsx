"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardSideLayout } from "@/app/_components/dashboard/dashboard-side-layout";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AlertCircle } from "lucide-react";
import { ReviewerFeedbackList } from "./reviewer-feedback-list.client";
import { ReviewerSidePanel } from "./reviewer-side-panel.client";
import { ReviewerUsageCard } from "./reviewer-usage-card.client";

type ReviewerPageProps = {
  reviewerId: string;
};

export function ReviewerPage({ reviewerId }: ReviewerPageProps) {
  const trpc = useTRPC();
  const reviewerQuery = useQuery(
    trpc.authenticated.projects.reviewer.get.queryOptions({ reviewerId }),
  );

  return (
    <DashboardPageContent
      breadcrumbs={[
        { label: "Users", link: "/users" },
        { label: reviewerQuery.data?.name ?? "User" },
      ]}
    >
      {matchQueryStatus(reviewerQuery, {
        Loading: (
          <DashboardSideLayout
            side={<Skeleton className="h-80 w-full rounded-xl" />}
          >
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </DashboardSideLayout>
        ),
        Errored: (error) => (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <AlertCircle />
              </EmptyMedia>
              <EmptyTitle>Failed to load user</EmptyTitle>
              <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
        Empty: (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>User not found</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ),
        Success: ({ data: reviewer }) => (
          <DashboardSideLayout side={<ReviewerSidePanel reviewer={reviewer} />}>
            <ReviewerUsageCard reviewerId={reviewerId} />
            <ReviewerFeedbackList feedback={reviewer.feedback} />
          </DashboardSideLayout>
        ),
      })}
    </DashboardPageContent>
  );
}

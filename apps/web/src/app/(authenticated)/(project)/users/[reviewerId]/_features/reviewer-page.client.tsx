"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardPageHeader } from "@/app/_components/dashboard/dashboard-page-header";
import { DashboardSideLayout } from "@/app/_components/dashboard/dashboard-side-layout";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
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
      title={reviewerQuery.data?.name}
      breadcrumbs={[
        { label: "Users", link: "/users" },
        { label: reviewerQuery.data?.name ?? "User" },
      ]}
    >
      {matchQueryStatus(reviewerQuery, {
        Loading: (
          <>
            {/* The name of the user. */}
            <Skeleton className="mb-7 h-8 w-56 md:h-9" />
            <DashboardSideLayout
              side={<Skeleton className="h-140 w-full rounded-xl" />}
            >
              <Skeleton className="h-72 w-full rounded-xl" />
              <Skeleton className="h-72 w-full rounded-xl" />
            </DashboardSideLayout>
          </>
        ),
        Errored: (error) => (
          <>
            <DashboardPageHeader title="User" />
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Failed to load user</EmptyTitle>
                <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </>
        ),
        Empty: (
          <>
            <DashboardPageHeader title="User" />
            <Empty>
              <EmptyHeader>
                <EmptyTitle>User not found</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </>
        ),
        Success: ({ data: reviewer }) => (
          <DashboardSideLayout side={<ReviewerSidePanel reviewer={reviewer} />}>
            <div className="flex flex-col gap-12">
              <ReviewerUsageCard reviewerId={reviewerId} />
              <ReviewerFeedbackList feedback={reviewer.feedback} />
            </div>
          </DashboardSideLayout>
        ),
      })}
    </DashboardPageContent>
  );
}

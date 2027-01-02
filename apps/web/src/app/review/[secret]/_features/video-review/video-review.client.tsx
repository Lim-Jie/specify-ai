"use client";

import { AppLogo } from "@/app/_components/app-logo";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { ReactNode } from "react";
import { ReviewLinkNotFound } from "../../_components/review-link-not-found";
import { ReviewerChip } from "../../_components/reviewer-chip";
import { ReviewWorkspace } from "./review-workspace.client";
import { StatusEmailDialog } from "./status-email-dialog.client";
import { useReviewPageQuery } from "./use-review-page-query";

// A failing player refetches the signed URL, but not more often than this, so
// a file that cannot play does not loop on the API.
const PLAYBACK_RETRY_INTERVAL_MS = 30 * 1000;

type VideoReviewProps = {
  secret: string;
  initialFeedbackId: string | null;
};

export function VideoReview({ secret, initialFeedbackId }: VideoReviewProps) {
  const reviewPageQuery = useReviewPageQuery(secret);

  function handlePlaybackError() {
    const sinceLastRead = Date.now() - reviewPageQuery.dataUpdatedAt;
    if (sinceLastRead >= PLAYBACK_RETRY_INTERVAL_MS) {
      void reviewPageQuery.refetch();
    }
  }

  return matchQueryStatus(reviewPageQuery, {
    Loading: (
      <ReviewShell
        title={<Skeleton className="h-8 w-72 max-w-full md:h-9" />}
        reviewerName={null}
      >
        <Skeleton className="aspect-video w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </ReviewShell>
    ),
    Errored: (error) => (
      <ReviewShell title={null} reviewerName={null}>
        <Empty className="lg:col-span-2">
          <EmptyHeader>
            <EmptyTitle>Failed to load the video</EmptyTitle>
            <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </ReviewShell>
    ),
    Empty: <ReviewLinkNotFound />,
    Success: ({ data }) => (
      <ReviewShell
        title={
          <h1 className="text-2xl font-semibold text-balance break-words md:text-3xl">
            {data.video.title}
          </h1>
        }
        reviewerName={data.reviewer?.name ?? null}
        emailAction={
          data.reviewer ? (
            <StatusEmailDialog secret={secret} videoId={data.video.id} />
          ) : null
        }
      >
        <ReviewWorkspace
          secret={secret}
          data={data}
          initialFeedbackId={initialFeedbackId}
          onPlaybackError={handlePlaybackError}
        />
      </ReviewShell>
    ),
  });
}

type ReviewShellProps = {
  title: ReactNode;
  reviewerName: string | null;
  emailAction?: ReactNode;
  children: ReactNode;
};

// The "Theater" layout: the player is the stage, the list column beside it on
// desktop and under it on a phone.
function ReviewShell({
  title,
  reviewerName,
  emailAction,
  children,
}: ReviewShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5 md:px-8">
          <AppLogo />
          <div className="flex items-center gap-3">
            {emailAction}
            <ReviewerChip name={reviewerName} />
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-7 px-5 pt-7 pb-16 md:px-8">
        {title}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
          {children}
        </div>
      </main>
    </div>
  );
}

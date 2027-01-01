"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  EmptyDescription,
  EmptyContent,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { Skeleton } from "@workspace/ui/components/skeleton";

import { UploadVideoDialog } from "./upload-video-dialog.client";
import { VideoUsageLine } from "./video-usage-line.client";
import { VideosTable } from "./videos-table.client";

type VideosListProps = {
  projectId: string;
};

const SKELETON_ROWS = 4;

export function VideosList({ projectId }: VideosListProps) {
  const trpc = useTRPC();

  const videosQuery = useQuery(
    trpc.authenticated.projects.video.list.queryOptions({ projectId }),
  );

  return (
    <div className="flex flex-col gap-4">
      <VideoUsageLine projectId={projectId} />
      {matchQueryStatus(videosQuery, {
        Loading: <VideosSkeleton />,
        Errored: (error) => (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Failed to load videos</EmptyTitle>
              <EmptyDescription>{getErrorMessage(error)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
        Empty: (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No videos yet</EmptyTitle>
              <EmptyDescription>
                Upload a video to collect timed feedback from your clients.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <UploadVideoDialog projectId={projectId} />
            </EmptyContent>
          </Empty>
        ),
        Success: ({ data: videos }) => (
          <VideosTable videos={videos} projectId={projectId} />
        ),
      })}
    </div>
  );
}

export function VideosSkeleton() {
  return (
    <div className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
      {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
        <div key={index} className="flex h-18 items-center gap-6 px-5">
          <Skeleton className="aspect-video w-20 shrink-0 rounded-md" />
          <Skeleton className="h-4 w-full max-w-56" />
          <Skeleton className="ml-auto hidden h-4 w-72 shrink-0 md:block" />
        </div>
      ))}
    </div>
  );
}

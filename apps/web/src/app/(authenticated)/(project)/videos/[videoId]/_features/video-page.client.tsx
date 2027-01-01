"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { DashboardPageHeader } from "@/app/_components/dashboard/dashboard-page-header";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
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
import { VideoPageHeader } from "./video-page-header.client";
import { VideoReview } from "./video-review.client";

type VideoPageProps = {
  videoId: string;
};

export function VideoPage({ videoId }: VideoPageProps) {
  const trpc = useTRPC();
  const videoQuery = useQuery(
    trpc.authenticated.projects.video.get.queryOptions({ videoId }),
  );

  return (
    <DashboardPageContent
      breadcrumbs={[
        { label: "Videos", link: "/videos" },
        { label: videoQuery.data?.title ?? "Video" },
      ]}
    >
      {/* The detail Sheet's Status and Assignee controls act on the active
          Project. */}
      <ActiveProjectContent
        loading={<VideoPageSkeleton />}
        emptyDescription="Choose a project from the sidebar to see its videos."
      >
        {() =>
          matchQueryStatus(videoQuery, {
            Loading: <VideoPageSkeleton />,
            Errored: (error) => (
              <>
                <DashboardPageHeader title="Video" />
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>Failed to load video</EmptyTitle>
                    <EmptyDescription>
                      {getErrorMessage(error)}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </>
            ),
            Empty: (
              <>
                <DashboardPageHeader title="Video" />
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>Video not found</EmptyTitle>
                  </EmptyHeader>
                </Empty>
              </>
            ),
            Success: ({ data: video }) => (
              <>
                <VideoPageHeader video={video} />
                <VideoReview
                  video={video}
                  onPlaybackError={() => void videoQuery.refetch()}
                />
              </>
            ),
          })
        }
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}

function VideoPageSkeleton() {
  return (
    <>
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <Skeleton className="h-8 w-64 md:h-9" />
        <Skeleton className="h-10 w-80 max-w-full" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="aspect-video w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    </>
  );
}

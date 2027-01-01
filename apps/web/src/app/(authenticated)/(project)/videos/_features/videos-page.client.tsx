"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { UploadVideoDialog } from "./upload-video-dialog.client";
import { VideosList, VideosSkeleton } from "./videos-list.client";

export function VideosPage() {
  const { activeProject } = useActiveProject();

  return (
    <DashboardPageContent
      title="Videos"
      actions={activeProject && <UploadVideo projectId={activeProject.id} />}
      breadcrumbs={[{ label: "Videos" }]}
    >
      <ActiveProjectContent
        loading={<VideosSkeleton />}
        emptyDescription="Choose a project from the sidebar to see its videos."
      >
        {({ id }) => <VideosList projectId={id} />}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}

type UploadVideoProps = {
  projectId: string;
};

/** Left out of an empty list, which has the same button under its text. */
function UploadVideo({ projectId }: UploadVideoProps) {
  const trpc = useTRPC();
  const { data: videos } = useQuery(
    trpc.authenticated.projects.video.list.queryOptions({ projectId }),
  );

  return videos?.length === 0 ? null : (
    <UploadVideoDialog projectId={projectId} />
  );
}

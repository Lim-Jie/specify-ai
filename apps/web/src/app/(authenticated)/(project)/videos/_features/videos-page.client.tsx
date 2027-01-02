"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { UploadVideoDialog } from "./upload-video-dialog.client";
import { VideosList, VideosSkeleton } from "./videos-list.client";

export function VideosPage() {
  const { activeProject } = useActiveProject();

  return (
    <DashboardPageContent
      title="Videos"
      // Here only: in the empty list it would close with the first upload.
      actions={
        activeProject && <UploadVideoDialog projectId={activeProject.id} />
      }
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

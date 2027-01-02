"use client";

import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { ExternalLink, MoreHorizontal, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { GetVideoOutput } from "../_services/get-video";
import { DeleteVideoDialog } from "@/app/_domains/video/video-actions/delete-video-dialog.client";
import { useVideoActions } from "@/app/_domains/video/video-actions/use-video-actions";
import { VideoSharePopover } from "./video-share-popover.client";
import { VideoTitleEditor } from "./video-title-editor.client";

type VideoPageHeaderProps = {
  video: GetVideoOutput;
};

export function VideoPageHeader({ video }: VideoPageHeaderProps) {
  const {
    renameMutation,
    replaceShareLinkMutation,
    setAnnotationsOpenMutation,
    deleteMutation,
  } = useVideoActions({ videoId: video.id, projectId: video.projectId });

  const router = useRouter();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // The review page opens a `ready` Video only.
  const reviewUrl = video.state === "ready" ? video.shareUrl : null;

  return (
    // As the shared header of a page, with a title that can be edited in place.
    <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <VideoTitleEditor
        title={video.title}
        isSaving={renameMutation.isPending}
        onRename={(title) =>
          renameMutation.mutateAsync({ videoId: video.id, title })
        }
      />
      <div className="flex shrink-0 flex-wrap items-center gap-2.5">
        <VideoSharePopover
          shareUrl={video.shareUrl}
          annotationsOpen={video.annotationsOpen}
          isReplacing={replaceShareLinkMutation.isPending}
          isUpdatingAnnotations={setAnnotationsOpenMutation.isPending}
          onReplaceLink={() =>
            replaceShareLinkMutation.mutateAsync({ videoId: video.id })
          }
          onAnnotationsOpenChange={(open) =>
            setAnnotationsOpenMutation.mutate({ videoId: video.id, open })
          }
        />
        {reviewUrl ? (
          <Button variant="outline" asChild>
            <a href={reviewUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink />
              Open review page
            </a>
          </Button>
        ) : (
          <Button variant="outline" disabled>
            <ExternalLink />
            Open review page
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Video actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setIsDeleteOpen(true)}
            >
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DeleteVideoDialog
          open={isDeleteOpen}
          onOpenChange={setIsDeleteOpen}
          feedbackCount={video.feedback.length}
          isDeleting={deleteMutation.isPending}
          onDelete={async () => {
            await deleteMutation.mutateAsync({ videoId: video.id });
            router.push("/videos");
          }}
        />
      </div>
    </header>
  );
}

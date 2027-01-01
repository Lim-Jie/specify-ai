"use client";

import { Button } from "@workspace/ui/components/button";
import { CopyButton } from "@workspace/ui/components/copy-button";
import { cn } from "@workspace/ui/lib/utils";
import { MessageSquare, Pencil, Share2 } from "lucide-react";
import { useState } from "react";
import { SelectionMarker } from "@/app/_domains/video/_components/selection-marker";
import { FeedbackStatusName } from "@/app/_domains/feedback/_components/feedback-status-name";
import { TicketId } from "@/app/_domains/feedback/_components/ticket-id";
import { formatFeedbackTime } from "@/app/_domains/video/_helpers/format-timecode";
import { mapSelectionToBox } from "@/app/_domains/video/_helpers/map-selection-to-box";
import type {
  ReviewFeedbackItem,
  ReviewVideo,
} from "../../_types/review-page-data";
import { DeleteFeedbackButton } from "./delete-feedback-button.client";
import { EditFeedbackForm } from "./edit-feedback-form.client";
import { FeedbackThread } from "./feedback-thread.client";
import { useOwnFeedbackMutations } from "./use-own-feedback-mutations";

// The thumbnail box is 16:9 whatever the Video's shape; the frame is
// letterboxed inside it and the Selection follows.
const THUMBNAIL_BOX = { width: 16, height: 9 };

type FeedbackCardProps = {
  secret: string;
  feedback: ReviewFeedbackItem;
  video: ReviewVideo;
  isOwn: boolean;
  isActive: boolean;
  canManage: boolean;
  canComment: boolean;
  link: string;
  onSelect: () => void;
};

export function FeedbackCard({
  secret,
  feedback,
  video,
  isOwn,
  isActive,
  canManage,
  canComment,
  link,
  onSelect,
}: FeedbackCardProps) {
  const [isEditingRequested, setIsEditing] = useState(false);
  const [isThreadOpen, setIsThreadOpen] = useState(false);
  // A refresh that finds the Feedback no longer editable closes the form.
  const isEditing = canManage && isEditingRequested;
  const { editFeedback, deleteFeedback } = useOwnFeedbackMutations({
    secret,
    videoId: video.id,
    feedbackId: feedback.id,
  });

  const geometry = mapSelectionToBox(
    feedback,
    { width: video.width ?? 16, height: video.height ?? 9 },
    THUMBNAIL_BOX,
  );

  return (
    <article
      id={`feedback-${feedback.id}`}
      className={cn(
        "px-4 pt-4 pb-2 transition-colors",
        isActive ? "bg-primary/5" : "hover:bg-accent/40",
      )}
    >
      <button
        type="button"
        className="flex w-full cursor-pointer items-start gap-4 rounded-md text-left ring-ring outline-none focus-visible:ring-2"
        onClick={onSelect}
        aria-pressed={isActive}
      >
        <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-black">
          {feedback.screenshotUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Screenshots come from the deployment's own storage host, and image optimization is off in next.config.mjs
            <img
              src={feedback.screenshotUrl}
              alt=""
              className="size-full object-contain"
            />
          ) : null}
          {geometry ? <SelectionMarker geometry={geometry} /> : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {isEditing ? null : (
            <p className="text-base leading-snug font-medium break-words whitespace-pre-wrap">
              {feedback.comment}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <FeedbackStatusName
                status={feedback.status}
                iconClassName="size-4"
              />
            </span>
            <TicketId ticketId={feedback.ticketId} />
            <span className="font-mono tabular-nums">
              {formatFeedbackTime(feedback.startMs, feedback.endMs)}
            </span>
            <span
              className={cn(
                "max-w-full truncate",
                isOwn && "font-medium text-foreground",
              )}
            >
              {isOwn ? "You" : feedback.reviewer.name}
            </span>
          </div>
        </div>
      </button>

      {/* Outside the select button: a textarea cannot sit inside a button. */}
      {isEditing ? (
        <div className="mt-3 mb-2">
          <EditFeedbackForm
            comment={feedback.comment}
            isSaving={editFeedback.isPending}
            onSave={(input) =>
              editFeedback.mutate(input, {
                onSuccess: () => setIsEditing(false),
              })
            }
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : (
        <div className="mt-1 -mr-2 flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            // Its icon, not its box, starts where the picture above it does.
            className="mr-auto -ml-2.5 text-sm text-muted-foreground"
            aria-expanded={isThreadOpen}
            onClick={() => setIsThreadOpen((open) => !open)}
          >
            <MessageSquare />
            {formatCommentCount(feedback.commentCount)}
          </Button>
          <CopyButton
            content={link}
            icon={Share2}
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground"
            aria-label="Copy link"
            title="Copy link"
          />
          {canManage ? (
            <>
              <Button
                size="icon-sm"
                variant="ghost"
                className="text-muted-foreground"
                aria-label="Edit comment"
                title="Edit comment"
                onClick={() => setIsEditing(true)}
              >
                <Pencil />
              </Button>
              <DeleteFeedbackButton
                isDeleting={deleteFeedback.isPending}
                onConfirm={() => deleteFeedback.mutate()}
              />
            </>
          ) : null}
        </div>
      )}

      {isThreadOpen ? (
        <FeedbackThread
          secret={secret}
          videoId={video.id}
          feedbackId={feedback.id}
          canComment={canComment}
        />
      ) : null}
    </article>
  );
}

function formatCommentCount(count: number) {
  if (count === 0) return "Comment";
  return count === 1 ? "1 comment" : `${count} comments`;
}

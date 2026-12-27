"use client";

import { RelativeTime } from "@/app/_components/relative-time.client";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import {
  ArrowRightLeft,
  CircleDot,
  MessageSquare,
  MessageSquareOff,
  Pencil,
} from "lucide-react";
import {
  describeTimelineEvent,
  getTimelineActorName,
  getTimelineActorSide,
  type TimelineEntryActor,
} from "../_helpers/describe-timeline-entry";
import type { FeedbackStatus } from "../_types/feedback-status";

/** One timeline entry as the dashboard and the review API hand it out. */
export type TimelineEntryView =
  | {
      kind: "created";
      id: string;
      createdAt: Date | string;
      actor: TimelineEntryActor;
    }
  | {
      kind: "edited";
      id: string;
      createdAt: Date | string;
      actor: TimelineEntryActor;
    }
  | {
      kind: "status";
      id: string;
      createdAt: Date | string;
      previousStatus: FeedbackStatus;
      newStatus: FeedbackStatus;
      actor: TimelineEntryActor;
    }
  | {
      kind: "comment";
      id: string;
      createdAt: Date | string;
      actor: TimelineEntryActor;
      body: string | null;
      isDeleted: boolean;
      canDelete: boolean;
    };

type FeedbackTimelineEntriesProps = {
  entries: TimelineEntryView[];
  /** Absent where nobody may delete, such as a page read without a Reviewer. */
  onDelete?: (commentId: string) => void;
  /** The comment being deleted, whose button waits. */
  deletingId?: string | null;
  /** Joins the entries with a line, where the list stands on its own. */
  isConnected?: boolean;
};

type EntryTimeProps = { at: Date | string };

function EntryTime({ at }: EntryTimeProps) {
  return (
    <span className="shrink-0 text-xs text-muted-foreground">
      <RelativeTime date={new Date(at)} />
    </span>
  );
}

/**
 * A Feedback's timeline, oldest first: created, Status changes, edits and
 * comments.
 * Everything a user wrote is rendered as text, never as markup.
 */
export function FeedbackTimelineEntries({
  entries,
  onDelete,
  deletingId,
  isConnected = false,
}: FeedbackTimelineEntriesProps) {
  return (
    <ol className="flex flex-col gap-3">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className={cn(
            "relative flex gap-2.5 text-sm",
            // From under this entry's icon to the top of the next one's.
            isConnected &&
              "not-last:before:absolute not-last:before:top-6 not-last:before:-bottom-2.5 not-last:before:left-2 not-last:before:w-px not-last:before:-translate-x-1/2 not-last:before:bg-border",
          )}
        >
          <TimelineIcon entry={entry} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <TimelineEntryBody
              entry={entry}
              onDelete={onDelete}
              isDeleting={deletingId === entry.id}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

type TimelineIconProps = { entry: TimelineEntryView };

function TimelineIcon({ entry }: TimelineIconProps) {
  const className = "mt-0.5 size-4 shrink-0 text-muted-foreground";
  switch (entry.kind) {
    case "created":
      return <CircleDot className={className} />;
    case "edited":
      return <Pencil className={className} />;
    case "status":
      return <ArrowRightLeft className={className} />;
    case "comment":
      return entry.isDeleted ? (
        <MessageSquareOff className={className} />
      ) : (
        <MessageSquare className={className} />
      );
  }
}

type TimelineEntryBodyProps = {
  entry: TimelineEntryView;
  onDelete?: (commentId: string) => void;
  isDeleting: boolean;
};

function TimelineEntryBody({
  entry,
  onDelete,
  isDeleting,
}: TimelineEntryBodyProps) {
  const name = getTimelineActorName(entry.actor);

  if (entry.kind !== "comment") {
    return (
      <div className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-muted-foreground">
          <span className="font-medium text-foreground">{name}</span>{" "}
          {describeTimelineEvent(entry)}
        </span>
        <EntryTime at={entry.createdAt} />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className="font-medium">{name}</span>
        <Badge variant="outline" className="px-1.5 py-0 text-[11px]">
          {getTimelineActorSide(entry.actor)}
        </Badge>
        {/* One unit, so Delete never wraps to a line of its own. */}
        <div className="flex grow items-center justify-between gap-1.5">
          <EntryTime at={entry.createdAt} />
          {entry.canDelete && onDelete && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-muted-foreground"
              disabled={isDeleting}
              onClick={() => onDelete(entry.id)}
            >
              Delete
            </Button>
          )}
        </div>
      </div>
      <p
        className={cn(
          "break-words whitespace-pre-wrap",
          entry.isDeleted && "text-muted-foreground italic",
        )}
      >
        {entry.isDeleted ? "Comment deleted." : entry.body}
      </p>
    </>
  );
}

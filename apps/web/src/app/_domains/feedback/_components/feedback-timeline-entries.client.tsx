"use client";

import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { format, formatDistanceToNow } from "date-fns";
import {
  ArrowRightLeft,
  CircleDot,
  MessageSquare,
  MessageSquareOff,
} from "lucide-react";
import {
  describeStatusChange,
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
};

type EntryTimeProps = { at: Date | string };

function EntryTime({ at }: EntryTimeProps) {
  const date = new Date(at);
  return (
    <time
      dateTime={date.toISOString()}
      title={format(date, "PPpp")}
      className="shrink-0 text-xs text-muted-foreground"
    >
      {formatDistanceToNow(date, { addSuffix: true })}
    </time>
  );
}

/**
 * A Feedback's timeline, oldest first: created, Status changes and comments.
 * Everything a user wrote is rendered as text, never as markup.
 */
export function FeedbackTimelineEntries({
  entries,
  onDelete,
  deletingId,
}: FeedbackTimelineEntriesProps) {
  return (
    <ol className="flex flex-col gap-3">
      {entries.map((entry) => (
        <li key={entry.id} className="flex gap-2.5 text-sm">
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
  if (entry.kind === "created") return <CircleDot className={className} />;
  if (entry.kind === "status") return <ArrowRightLeft className={className} />;
  return entry.isDeleted ? (
    <MessageSquareOff className={className} />
  ) : (
    <MessageSquare className={className} />
  );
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
          {entry.kind === "created"
            ? "left this feedback."
            : describeStatusChange(entry.previousStatus, entry.newStatus)}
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
        <EntryTime at={entry.createdAt} />
        {entry.canDelete && onDelete && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-6 px-2 text-xs text-muted-foreground"
            disabled={isDeleting}
            onClick={() => onDelete(entry.id)}
          >
            Delete
          </Button>
        )}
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

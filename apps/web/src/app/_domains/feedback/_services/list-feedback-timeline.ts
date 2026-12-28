import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { FeedbackStatusEnum } from "../_helpers/feedback-status";
import type { FeedbackStatus } from "../_types/feedback-status";
import type { TimelineViewer } from "../_types/feedback-timeline";

// Who a timeline entry names. Only a display name ever leaves: never an
// email, never an account id, so a Reviewer reads the same entries a Member does.
type TimelineActor =
  | { kind: "member"; name: string | null }
  | { kind: "reviewer"; name: string | null }
  | { kind: "agent" }
  | { kind: "tracker"; tracker: string };

const TRACKER_NAMES: Record<string, string> = {
  github: "GitHub",
  linear: "Linear",
  jira: "Jira",
  trello: "Trello",
};

function readStatus(value: string): FeedbackStatus | null {
  const parsed = FeedbackStatusEnum.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function toStatusActor(row: {
  actorKind: string;
  origin: string | null;
  actorUser: { name: string } | null;
}): TimelineActor {
  if (row.actorKind === "agent") return { kind: "agent" };
  if (row.actorKind === "tracker") {
    return {
      kind: "tracker",
      tracker: TRACKER_NAMES[row.origin ?? ""] ?? "A tracker",
    };
  }
  return { kind: "member", name: row.actorUser?.name ?? null };
}

/**
 * A Feedback's timeline, oldest first: its creation, each real Status change
 * and each edit of its text with who made it, and its comments, deleted ones
 * kept as a marker. A
 * Feedback older than the Status change record has no Status entries: the
 * timeline leaves out what was never recorded. The caller has already
 * checked that the viewer can see the Feedback.
 */
export async function listFeedbackTimeline(
  { feedbackId, viewer }: { feedbackId: string; viewer: TimelineViewer },
  db: typeof prisma = prisma,
) {
  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId },
    select: {
      id: true,
      createdAt: true,
      reviewer: { select: { name: true } },
      statusChanges: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          createdAt: true,
          previousStatus: true,
          newStatus: true,
          actorKind: true,
          origin: true,
          actorUser: { select: { name: true } },
        },
      },
      edits: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          createdAt: true,
          editorUser: { select: { name: true } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          createdAt: true,
          authorKind: true,
          authorUserId: true,
          authorReviewerId: true,
          body: true,
          deletedAt: true,
          authorUser: { select: { name: true } },
          authorReviewer: { select: { name: true } },
        },
      },
    },
  });

  if (!feedback) {
    throw new NotFoundError("Feedback not found.");
  }

  const created = {
    kind: "created" as const,
    id: `created-${feedback.id}`,
    createdAt: feedback.createdAt,
    actor: { kind: "reviewer" as const, name: feedback.reviewer.name },
  };

  const statusEntries = feedback.statusChanges.flatMap((row) => {
    const previousStatus = readStatus(row.previousStatus);
    const newStatus = readStatus(row.newStatus);
    if (!previousStatus || !newStatus) return [];
    return [
      {
        kind: "status" as const,
        id: row.id,
        createdAt: row.createdAt,
        previousStatus,
        newStatus,
        actor: toStatusActor(row),
      },
    ];
  });

  const editEntries = feedback.edits.map((row) => ({
    kind: "edited" as const,
    id: row.id,
    createdAt: row.createdAt,
    actor: { kind: "member" as const, name: row.editorUser?.name ?? null },
  }));

  const commentEntries = feedback.comments.map((row) => {
    const isMember = row.authorKind === "member";
    const isOwn =
      viewer.kind === "member"
        ? isMember && row.authorUserId === viewer.userId
        : !isMember &&
          viewer.reviewerId !== null &&
          row.authorReviewerId === viewer.reviewerId;
    const actor: TimelineActor = isMember
      ? { kind: "member", name: row.authorUser?.name ?? null }
      : { kind: "reviewer", name: row.authorReviewer?.name ?? null };
    const isDeleted = row.deletedAt !== null;
    return {
      kind: "comment" as const,
      id: row.id,
      createdAt: row.createdAt,
      actor,
      // A deleted comment keeps its place, never its text.
      body: isDeleted ? null : row.body,
      isDeleted,
      canDelete: isOwn && !isDeleted,
    };
  });

  // Creation always comes first; on a tie, a Status change or an edit comes
  // before a comment, since the sort is stable.
  const entries = [...statusEntries, ...editEntries, ...commentEntries].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );

  return { entries: [created, ...entries] };
}

export type ListFeedbackTimelineOutput = Awaited<
  ReturnType<typeof listFeedbackTimeline>
>;

export type FeedbackTimelineEntry =
  ListFeedbackTimelineOutput["entries"][number];

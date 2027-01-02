import {
  FeedbackStatusEnum,
  type FeedbackStatus,
} from "@/app/_domains/feedback";

// Status convergence (ADR-0025): every change of a Feedback's Status goes
// through this module, so no writer hand-writes the event, its `origin` or its
// Status actor. Plain functions: the store and the event sender are injected.

type Tracker = "github" | "linear" | "jira" | "trello";

/** Who drove the change: a User in the inbox, the Agent, or a Tracker sync. */
export type StatusActor = "user" | "agent" | Tracker;

/** The data of one `feedback/status-changed` event. */
export type StatusChangedEventData = {
  feedbackId: string;
  newStatus: FeedbackStatus;
  previousStatus: FeedbackStatus;
  origin?: Tracker;
  actor: "user" | "agent" | "tracker";
  /** The Status change row a real change wrote; absent on a User's no-op. */
  statusChangeId?: string;
};

/** Who a Status change row names: the kind of actor, and the account of a User. */
export type StatusChangeActor = {
  actorKind: StatusChangedEventData["actor"];
  origin?: Tracker;
  actorUserId?: string;
};

/** The Issue state an Issue link records at its last convergence, per Tracker. */
export type IssueStateByTracker = {
  github: { issueState: "open" | "closed" };
  linear: { issueStateId: string; issueStateType: string };
  jira: { issueStatusCategory: string };
  trello: { listId: string; archived: boolean };
};

// The Trackers whose Issue links record a Mirrored Status and go through the
// inbound decision (ADR-0025).
export type MirroringTracker = Tracker;

/** The Issue state a Tracker sync records on its Issue link, per Tracker. */
export type IssueLinkUpdate = {
  [T in Tracker]: {
    tracker: T;
    id: string;
    data: IssueStateByTracker[T] & { mirroredStatus: FeedbackStatus };
  };
}[Tracker];

/** What a delivery names: the Issue, scoped to what identified the delivery. */
export type IssueReference<T extends MirroringTracker = MirroringTracker> = {
  jira: { tracker: "jira"; issueId: string; installationId: string };
  // A signed GitHub delivery names its repository; issue numbers are unique in
  // it. The name changes with a rename, the id within its Installation does not.
  github: {
    tracker: "github";
    repoFullName: string;
    repo?: { id: number; installationId: number };
    issueNumber: number;
  };
  linear: { tracker: "linear"; issueId: string; installationId: string };
  // Scoped to the Project link whose board webhook delivered it.
  trello: { tracker: "trello"; cardId: string; projectTrelloLinkId: string };
}[T];

/** An Issue link as the inbound decision reads it, with its Feedback's Status. */
export type MirroredIssueLink<T extends MirroringTracker = MirroringTracker> = {
  tracker: T;
  id: string;
  feedbackId: string;
  feedbackStatus: FeedbackStatus;
  /** Null, or a Status other than `feedbackStatus`, means pending. */
  mirroredStatus: FeedbackStatus | null;
  issueState: IssueStateByTracker[T];
};

/** The Issue state a link that is not pending records, per Tracker. */
export type IssueStateRefresh = {
  [T in MirroringTracker]: {
    tracker: T;
    id: string;
    issueState: IssueStateByTracker[T];
  };
}[MirroringTracker];

/** The Issue link of one Tracker that mirrors a Feedback. */
export type FeedbackIssueLinkReference<
  T extends MirroringTracker = MirroringTracker,
> = { tracker: T; feedbackId: string };

/**
 * A Feedback a guarded write wrote, with the Status it had before the write,
 * and the Status change row written with it when the Status really changed.
 */
export type WrittenStatus = {
  id: string;
  previousStatus: FeedbackStatus;
  statusChangeId?: string;
};

export type StatusConvergenceStore = {
  /**
   * Writes `status` to each Feedback whose Status is in `from` (any Status
   * when omitted), in one guarded write, and returns those it wrote with the
   * Status each had before, read in the same transaction. Each real change
   * writes a Status change row naming `changedBy`, in the same transaction. An
   * `issueLink` is updated in it too, whether or not the Feedback was written.
   */
  writeStatuses(input: {
    feedbackIds: string[];
    status: FeedbackStatus;
    from?: FeedbackStatus[];
    issueLink?: IssueLinkUpdate;
    changedBy: StatusChangeActor;
  }): Promise<WrittenStatus[]>;
  /** Answers a link of the reference's Tracker. */
  findIssueLink(reference: IssueReference): Promise<MirroredIssueLink | null>;
  /** Answers the Feedback's link of that Tracker, with the Feedback's Status read now. */
  findFeedbackIssueLink(
    reference: FeedbackIssueLinkReference,
  ): Promise<MirroredIssueLink | null>;
  /** Records a convergence: the Mirrored Status and the Issue state it converged on. */
  recordConvergence(update: IssueLinkUpdate): Promise<void>;
  /** Records the Issue state of a link that is not pending, leaving its Mirrored Status. */
  refreshIssueState(refresh: IssueStateRefresh): Promise<void>;
  /** Deletes the Issue link and leaves its Feedback alone. */
  detachIssueLink(link: MirroredIssueLink): Promise<void>;
};

export type StatusConvergence = {
  store: StatusConvergenceStore;
  sendEvents: (events: StatusChangedEventData[]) => void | Promise<void>;
};

type UpdateStatusInput = {
  feedbackIds: string[];
  status: FeedbackStatus;
  /** Writes only Feedbacks still in this Status, as Restore does from Archived. */
  onlyFrom?: FeedbackStatus;
  /** The Issue link of the Tracker that drove the change, recorded atomically with it. */
  issueLink?: IssueLinkUpdate;
} & (
  | { actor: "user"; /** The account in the inbox. */ actingUserId: string }
  | { actor: Exclude<StatusActor, "user">; actingUserId?: never }
);

/** Change a Status: writes it, emits one event per Feedback written, and returns their ids. */
export async function updateStatus(
  {
    feedbackIds,
    status,
    onlyFrom,
    actor,
    actingUserId,
    issueLink,
  }: UpdateStatusInput,
  { store, sendEvents }: StatusConvergence,
) {
  if (feedbackIds.length === 0) return [];

  // ADR-0007: a User re-setting the same Status still converges the Trackers,
  // the Agent and a Tracker only write a real change.
  const from =
    actor === "user"
      ? onlyFrom && [onlyFrom]
      : FeedbackStatusEnum.options.filter(
          (candidate) =>
            candidate !== status && (!onlyFrom || candidate === onlyFrom),
        );

  const eventActor = toEventActor(actor);
  const written = await store.writeStatuses({
    feedbackIds,
    status,
    from,
    issueLink,
    changedBy: {
      actorKind: eventActor.actor,
      ...(eventActor.origin && { origin: eventActor.origin }),
      ...(actingUserId && { actorUserId: actingUserId }),
    },
  });

  // The acting account stays on the row: the event reaches the public
  // Webhooks and the Trackers, which have no use for it.
  if (written.length > 0) {
    await sendEvents(
      written.map(({ id, previousStatus, statusChangeId }) => ({
        feedbackId: id,
        newStatus: status,
        previousStatus,
        ...eventActor,
        ...(statusChangeId && { statusChangeId }),
      })),
    );
  }

  return written.map(({ id }) => id);
}

function toEventActor(
  actor: StatusActor,
): Pick<StatusChangedEventData, "origin" | "actor"> {
  if (actor === "user" || actor === "agent") return { actor };
  return { origin: actor, actor: "tracker" };
}

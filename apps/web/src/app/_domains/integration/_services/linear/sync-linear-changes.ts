import { DomainError } from "@/server/errors/domain-errors";
import { inngest } from "@/server/inngest";
import { buildEvent, linearWebhookIssueEvent } from "@/server/inngest/events";
import { RatelimitedLinearError } from "@linear/sdk";
import { prisma } from "@workspace/db";
import {
  listChangedLinearIssues,
  listLinkedLinearIssues,
  type ObservedLinearIssue,
} from "./_linear-issue-queries";
import { runWithLinearClient } from "./run-with-linear-client";

const MINUTE_MS = 60_000;
// Kept short for an outage, and never beyond the hour Linear counts requests in.
const DEFAULT_PAUSE_MS = 3 * MINUTE_MS;
const LONGEST_PAUSE_MS = 60 * MINUTE_MS;

type SyncLinearChangesInput = {
  installationId: string;
  /** Reads every linked Issue instead of the changed ones, to find deleted ones. */
  everyIssue: boolean;
  now?: Date;
};

type LinkedIssue = {
  issueId: string;
  issueStateId: string;
  issueStateType: string;
  projectLinearLinkId: string;
  projectLinearLink: { teamId: string };
};

/**
 * One look at a workspace whose webhooks do not reach this server. It decides
 * nothing: each linked Issue that moved or is gone gets the event its webhook
 * would have sent, and the sync that answers that event reads the Issue again.
 */
export async function syncLinearChanges(
  { installationId, everyIssue, now = new Date() }: SyncLinearChangesInput,
  db: typeof prisma = prisma,
) {
  const installation = await db.linearInstallation.findUnique({
    where: { id: installationId },
    select: { organizationId: true, linearOrgId: true, issuesSeenUntil: true },
  });
  if (!installation) return { skipped: "no_installation" } as const;

  const since = installation.issuesSeenUntil;
  if (!since) {
    // The first look only marks where to start: what moved before it, while
    // nothing was looking, must not change old Feedback all at once.
    await db.linearInstallation.update({
      where: { id: installationId },
      data: { issuesSeenUntil: now },
    });
    return { skipped: "first_look" } as const;
  }

  const links = everyIssue ? await listLinks(db, installationId) : [];
  if (everyIssue && links.length === 0) {
    return { skipped: "no_linked_issue" } as const;
  }

  let looked;
  try {
    looked = await runWithLinearClient(
      installation.organizationId,
      async (client) =>
        everyIssue
          ? listLinkedLinearIssues(
              client,
              links.map(({ issueId, projectLinearLink: { teamId } }) => ({
                issueId,
                teamId,
              })),
            )
          : {
              issues: await listChangedLinearIssues(client, since),
              visibleTeamIds: null,
            },
      db,
    );
  } catch (error) {
    // Disconnected, or a key Linear no longer accepts, which is now recorded.
    if (error instanceof DomainError) {
      return { skipped: "connection_unavailable", reason: error.message };
    }
    await db.linearInstallation.updateMany({
      where: { id: installationId },
      data: { issueChecksPausedUntil: getPauseEnd(error, now) },
    });
    throw error;
  }

  const { issues, visibleTeamIds } = looked;
  const linked = everyIssue
    ? links
    : await listLinks(
        db,
        installationId,
        issues.map(({ id }) => id),
      );
  const observed = new Map(issues.map((issue) => [issue.id, issue]));

  const events = linked.flatMap((link) => {
    const action = getAction(link, observed.get(link.issueId), {
      since,
      visibleTeamIds,
    });
    return action
      ? [
          buildEvent(linearWebhookIssueEvent, {
            action,
            organizationId: installation.linearOrgId,
            installationId,
            issue: { id: link.issueId },
          }),
        ]
      : [];
  });
  // Sent before the mark moves on, so a failed send is looked at again.
  if (events.length > 0) await inngest.send(events);

  if (visibleTeamIds) {
    await markUnavailableTeams(db, links, visibleTeamIds);
    return { read: issues.length, changed: events.length };
  }

  const newest = Math.max(
    since.getTime(),
    ...issues.map(({ updatedAt }) => new Date(updatedAt).getTime()),
  );
  if (newest > since.getTime()) {
    await db.linearInstallation.updateMany({
      where: { id: installationId },
      data: { issuesSeenUntil: new Date(newest) },
    });
  }
  return { read: issues.length, changed: events.length };
}

function listLinks(
  db: typeof prisma,
  installationId: string,
  issueIds?: string[],
): Promise<LinkedIssue[]> {
  return db.feedbackLinearIssueLink.findMany({
    where: {
      projectLinearLink: { linearInstallationId: installationId },
      ...(issueIds && { issueId: { in: issueIds } }),
    },
    select: {
      issueId: true,
      issueStateId: true,
      issueStateType: true,
      projectLinearLinkId: true,
      projectLinearLink: { select: { teamId: true } },
    },
  });
}

/** The webhook action this Issue is owed, or null when nothing happened to it. */
function getAction(
  link: LinkedIssue,
  issue: ObservedLinearIssue | undefined,
  {
    since,
    visibleTeamIds,
  }: { since: Date; visibleTeamIds: Set<string> | null },
) {
  if (!issue) {
    return visibleTeamIds?.has(link.projectLinearLink.teamId) ? "remove" : null;
  }
  if (issue.trashed) return "remove";

  const hasMoved =
    issue.state.id !== link.issueStateId ||
    issue.state.type !== link.issueStateType;
  return hasMoved && new Date(issue.updatedAt) >= since ? "update" : null;
}

// Linear answers an issue of a team the key cannot see like a deleted one, so
// the links stay and the settings of the Project say what is wrong.
async function markUnavailableTeams(
  db: typeof prisma,
  links: LinkedIssue[],
  visibleTeamIds: Set<string>,
) {
  const unavailable = new Set(
    links
      .filter(
        ({ projectLinearLink }) =>
          !visibleTeamIds.has(projectLinearLink.teamId),
      )
      .map(({ projectLinearLinkId }) => projectLinearLinkId),
  );
  if (unavailable.size === 0) return;

  await db.projectLinearLink.updateMany({
    where: { id: { in: [...unavailable] } },
    data: { linkHealthIssue: "stale_team" },
  });
}

function getPauseEnd(error: unknown, now: Date) {
  const pause = getPause(error, now);
  return new Date(
    now.getTime() + Math.min(Math.max(pause, MINUTE_MS), LONGEST_PAUSE_MS),
  );
}

// Linear says how long to wait, in seconds, or when it counts afresh.
function getPause(error: unknown, now: Date) {
  if (!(error instanceof RatelimitedLinearError)) return DEFAULT_PAUSE_MS;
  if (error.retryAfter) return error.retryAfter * 1000;
  if (error.requestsResetAt) return error.requestsResetAt - now.getTime();
  return LONGEST_PAUSE_MS;
}

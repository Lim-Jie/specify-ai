import { inngest } from "@/server/inngest";
import { buildEvent, jiraWebhookIssueEvent } from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import { findChangedJiraIssues } from "../../_helpers/jira/find-changed-jira-issues";
import { JiraNotConnectedError, JiraReauthRequiredError } from "./jira-errors";
import {
  ISSUE_STATES_LIMIT,
  isJiraProjectVisible,
  isJiraUnauthorizedError,
  JiraRequestError,
  listJiraIssueStates,
} from "./jira-rest-client";
import {
  getJiraAuthorization,
  getUnverifiedJiraAuthorization,
} from "./token-access";

// How long a connection rests after a failed check, unless Jira asks for more.
const BACK_OFF_MS = 5 * 60_000;

/**
 * The scheduled check of one connection: reads its mirrored issues from Jira in
 * bulk and reports each difference with the event a webhook would have sent, so
 * what a change means is still decided in one place. Never throws for Jira's
 * sake: one broken connection must not stop the others.
 */
export async function syncJiraIssueChanges(
  installationId: string,
  now: Date = new Date(),
  db: typeof prisma = prisma,
) {
  // Taken before Jira is asked, so that two runs never overlap and a run that
  // dies half-way leaves the connection resting.
  const restUntil = (ms: number) => new Date(now.getTime() + ms);
  const claim = await db.jiraInstallation.updateMany({
    where: {
      id: installationId,
      healthState: "connected",
      OR: [{ nextIssueCheckAt: null }, { nextIssueCheckAt: { lte: now } }],
    },
    data: { nextIssueCheckAt: restUntil(BACK_OFF_MS) },
  });
  if (claim.count === 0) return { skipped: "not_due" } as const;

  try {
    const outcome = await reportDifferences(installationId, db);
    await db.jiraInstallation.updateMany({
      where: { id: installationId },
      data: { nextIssueCheckAt: null },
    });
    return outcome;
  } catch (error) {
    // Already recorded, and announced to those who can reconnect.
    if (
      error instanceof JiraReauthRequiredError ||
      error instanceof JiraNotConnectedError
    ) {
      return { skipped: "reauthorization_required" } as const;
    }

    const retryAfterMs =
      error instanceof JiraRequestError ? (error.retryAfterMs ?? 0) : 0;
    if (retryAfterMs > BACK_OFF_MS) {
      await db.jiraInstallation.updateMany({
        where: { id: installationId },
        data: { nextIssueCheckAt: restUntil(retryAfterMs) },
      });
    }
    console.error(`[jira] scheduled check failed for ${installationId}`, error);
    return { skipped: "check_failed" } as const;
  }
}

export type SyncJiraIssueChangesOutput = Awaited<
  ReturnType<typeof syncJiraIssueChanges>
>;

async function reportDifferences(installationId: string, db: typeof prisma) {
  const installation = await db.jiraInstallation.findUnique({
    where: { id: installationId },
    select: { organizationId: true, cloudId: true, issueChangesSince: true },
  });
  if (!installation) throw new JiraNotConnectedError();
  const { organizationId, cloudId } = installation;

  const links = await db.feedbackJiraIssueLink.findMany({
    where: { projectJiraLink: { jiraInstallationId: installationId } },
    select: {
      issueId: true,
      issueKey: true,
      issueStatusCategory: true,
      createdAt: true,
      projectJiraLink: {
        select: { id: true, jiraProjectId: true, linkHealthIssue: true },
      },
    },
  });
  if (links.length === 0) return { changed: 0, deleted: 0 };

  const authorization = await getUnverifiedJiraAuthorization(organizationId);
  const changed: typeof links = [];
  const absent: typeof links = [];
  for (let start = 0; start < links.length; start += ISSUE_STATES_LIMIT) {
    const batch = links.slice(start, start + ISSUE_STATES_LIMIT);
    const states = await listJiraIssueStates(
      authorization,
      cloudId,
      batch.map(({ issueId }) => issueId),
    ).catch(async (error: unknown) => {
      // Says whether the token is dead, or only this request was refused.
      if (isJiraUnauthorizedError(error)) {
        await getJiraAuthorization(organizationId);
      }
      throw error;
    });
    const found = findChangedJiraIssues({
      links: batch,
      ...states,
      since: installation.issueChangesSince,
    });
    changed.push(...found.changed);
    absent.push(...found.absent);
  }

  const deleted = await findDeletedIssues(
    { links, absent, organizationId, cloudId },
    db,
  );

  const events = [
    ...changed.map((link) => ({ link, webhookEvent: "jira:issue_updated" })),
    // The handler reads each one again before it believes this.
    ...deleted.map((link) => ({ link, webhookEvent: "jira:issue_deleted" })),
  ].map(({ link, webhookEvent }) =>
    buildEvent(jiraWebhookIssueEvent, {
      installationId,
      issueId: link.issueId,
      webhookEvent,
    }),
  );
  if (events.length > 0) await inngest.send(events);

  return { changed: changed.length, deleted: deleted.length };
}

type LinkedIssue = {
  projectJiraLink: {
    id: string;
    jiraProjectId: string;
    linkHealthIssue: string | null;
  };
};

/**
 * Jira leaves an issue out of a bulk answer when it is deleted, and just the
 * same when the account may no longer see its Jira project. Only the first is a
 * deletion, so a project that is out of sight keeps all its Issue links and is
 * marked stale until it can be seen again.
 */
async function findDeletedIssues<T extends LinkedIssue>(
  {
    links,
    absent,
    organizationId,
    cloudId,
  }: { links: T[]; absent: T[]; organizationId: string; cloudId: string },
  db: typeof prisma,
): Promise<T[]> {
  const inDoubt = new Map(
    [
      ...absent,
      ...links.filter(
        ({ projectJiraLink }) =>
          projectJiraLink.linkHealthIssue === "stale_project",
      ),
    ].map(({ projectJiraLink }) => [projectJiraLink.id, projectJiraLink]),
  );
  if (inDoubt.size === 0) return [];

  const authorization = await getJiraAuthorization(organizationId);
  const hiddenLinkIds = new Set<string>();
  for (const { id, jiraProjectId, linkHealthIssue } of inDoubt.values()) {
    const isStale = !(await isJiraProjectVisible(
      authorization,
      cloudId,
      jiraProjectId,
    ));
    if (isStale) hiddenLinkIds.add(id);
    if (isStale !== (linkHealthIssue === "stale_project")) {
      await db.projectJiraLink.updateMany({
        where: { id },
        data: { linkHealthIssue: isStale ? "stale_project" : null },
      });
    }
  }
  return absent.filter(
    ({ projectJiraLink }) => !hiddenLinkIds.has(projectJiraLink.id),
  );
}

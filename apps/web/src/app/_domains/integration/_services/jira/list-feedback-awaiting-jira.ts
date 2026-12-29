import { prisma } from "@workspace/db";

/**
 * The Feedbacks whose Status their Jira issue showed once and does not show now
 * (ADR-0025). A link that never was in step is an older difference, which nobody
 * asked to settle in Jira.
 */
export async function listFeedbackAwaitingJira(
  installationId: string,
  db: typeof prisma = prisma,
) {
  const links = await db.feedbackJiraIssueLink.findMany({
    where: {
      mirroredStatus: { not: null },
      projectJiraLink: {
        jiraInstallation: { id: installationId, healthState: "connected" },
      },
    },
    select: {
      feedbackId: true,
      mirroredStatus: true,
      feedback: { select: { status: true } },
    },
  });

  return links
    .filter(
      ({ mirroredStatus, feedback }) => mirroredStatus !== feedback.status,
    )
    .map(({ feedbackId }) => feedbackId);
}

export type ListFeedbackAwaitingJiraOutput = Awaited<
  ReturnType<typeof listFeedbackAwaitingJira>
>;

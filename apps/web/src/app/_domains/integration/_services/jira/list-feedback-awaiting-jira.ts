import { prisma } from "@workspace/db";

/** The Feedbacks whose Status their Jira issue does not show yet (ADR-0025). */
export async function listFeedbackAwaitingJira(
  installationId: string,
  db: typeof prisma = prisma,
) {
  const links = await db.feedbackJiraIssueLink.findMany({
    where: {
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

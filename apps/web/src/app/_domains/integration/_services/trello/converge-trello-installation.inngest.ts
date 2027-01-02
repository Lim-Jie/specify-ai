import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { trelloInstallationConnectedEvent } from "@/server/inngest/events";
import { prismaStatusConvergence } from "../_prisma-status-convergence";
import { convergeTracker } from "../converge-tracker";
import { trelloTrackerWriter } from "./_trello-tracker-adapter";

/**
 * Moves the cards of a connection that was just restored to where their Status
 * says. A Status that changed while Trello refused the old token left its link
 * pending, and a pending link lets no change in from Trello until it has
 * converged.
 */
export const convergeTrelloInstallation = inngest.createFunction(
  {
    id: "converge-trello-installation",
    retries: 2,
    concurrency: { key: "event.data.installationId", limit: 1 },
    triggers: [{ event: trelloInstallationConnectedEvent }],
  },
  async ({ event, step }) => {
    const pending = await step.run("list-pending-links", async () => {
      const links = await prisma.feedbackTrelloIssueLink.findMany({
        where: {
          // A link that never was in step is an older difference, which nobody
          // asked to settle in Trello.
          mirroredStatus: { not: null },
          projectTrelloLink: {
            trelloInstallationId: event.data.installationId,
          },
        },
        select: {
          feedbackId: true,
          mirroredStatus: true,
          feedback: { select: { status: true } },
        },
      });
      return links
        .filter((link) => link.mirroredStatus !== link.feedback.status)
        .map(({ feedbackId }) => feedbackId);
    });

    // One step per Feedback, so one failure neither stops nor repeats the others.
    let failed = 0;
    for (const feedbackId of pending) {
      try {
        await step.run(`converge-${feedbackId}`, () =>
          convergeTracker(
            { feedbackId },
            trelloTrackerWriter(prisma),
            prismaStatusConvergence(prisma, { awaitEvents: true }),
          ),
        );
      } catch (error) {
        failed += 1;
        console.error(
          `[trello] Feedback ${feedbackId} still waits for Trello:`,
          error,
        );
      }
    }

    return { pending: pending.length, failed };
  },
);

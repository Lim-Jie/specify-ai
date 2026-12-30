import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { linearInstallationConnectedEvent } from "@/server/inngest/events";
import { prismaStatusConvergence } from "../_prisma-status-convergence";
import { convergeTracker } from "../converge-tracker";
import { linearTrackerAdapter } from "./_linear-tracker-adapter";

/**
 * Brings the Issues of a connection that was just restored up to date. A Status
 * that changed while Linear refused the old token or key left its link pending,
 * and a pending link lets no change in from Linear until it has converged.
 */
export const convergeLinearInstallation = inngest.createFunction(
  {
    id: "converge-linear-installation",
    retries: 1,
    concurrency: { key: "event.data.installationId", limit: 1 },
    triggers: [{ event: linearInstallationConnectedEvent }],
  },
  async ({ event, step }) => {
    const pending = await step.run("list-pending-links", async () => {
      const links = await prisma.feedbackLinearIssueLink.findMany({
        where: {
          projectLinearLink: {
            linearInstallationId: event.data.installationId,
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
    for (const feedbackId of pending) {
      await step
        .run(`converge-${feedbackId}`, () =>
          convergeTracker(
            { feedbackId },
            linearTrackerAdapter(prisma),
            prismaStatusConvergence(prisma, { awaitEvents: true }),
          ),
        )
        .catch((error: unknown) => {
          console.error(
            `[linear] Feedback ${feedbackId} still waits for Linear:`,
            error,
          );
        });
    }

    return { pending: pending.length };
  },
);

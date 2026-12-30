import { prisma } from "@workspace/db";
import { DomainError } from "@/server/errors/domain-errors";
import { inngest } from "@/server/inngest";
import { getValidLinearAccessToken } from "./token-access";

/**
 * Linear's refresh token lapses 30 days after it was issued, and only a
 * renewal issues a new one. Renewal is otherwise lazy, so an Organization that
 * sent nothing to Linear for 30 days would find the connection dead. Weekly
 * rather than monthly, so two failed runs still leave a fortnight of headroom.
 */
export const renewLinearTokens = inngest.createFunction(
  {
    id: "renew-linear-tokens",
    retries: 1,
    triggers: [{ cron: "TZ=UTC 0 5 * * 1" }],
  },
  async ({ step }) => {
    const installations = await step.run("list-installations", () =>
      prisma.linearInstallation.findMany({
        // A refused Installation has no grant left to renew, and an API key
        // never had one.
        where: {
          healthState: "connected",
          connectedWith: "oauth",
          refreshToken: { not: null },
        },
        select: { organizationId: true },
      }),
    );

    // One step per Installation, so one failing renewal neither stops nor
    // repeats the others. A failure waits for next week's run.
    for (const { organizationId } of installations) {
      await step.run(`renew-${organizationId}`, async () => {
        try {
          await getValidLinearAccessToken(organizationId);
          return { organizationId, outcome: "valid" };
        } catch (error) {
          const outcome =
            error instanceof DomainError ? "reconnect_required" : "failed";
          return { organizationId, outcome, reason: String(error) };
        }
      });
    }

    return { checked: installations.length };
  },
);

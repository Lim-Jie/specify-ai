import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { linearOAuthRevokedEvent } from "@/server/inngest/events";

export const handleLinearOAuthRevoked = inngest.createFunction(
  {
    id: "handle-linear-oauth-revoked",
    retries: 2,
    triggers: [{ event: linearOAuthRevokedEvent }],
  },
  async ({ event }) => {
    const { installationId } = event.data;
    if (!installationId) return { skipped: "no_installation_id" };

    await prisma.linearInstallation.deleteMany({
      // Removing the app from a workspace says nothing about an API key that has
      // taken its place since.
      where: { id: installationId, connectedWith: "oauth" },
    });

    return { deletedInstallation: installationId };
  },
);

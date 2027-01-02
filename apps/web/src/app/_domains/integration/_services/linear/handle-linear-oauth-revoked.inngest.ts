import { prisma } from "@workspace/db";
import { inngest } from "@/server/inngest";
import { linearOAuthRevokedEvent } from "@/server/inngest/events";
import { getLinearClient, isAcceptedByLinear } from "./linear-client";
import { LinearReauthRequiredError } from "./linear-errors";
import { getValidLinearAccessToken } from "./token-access";
import { decryptToken } from "./token-crypto";

export const handleLinearOAuthRevoked = inngest.createFunction(
  {
    id: "handle-linear-oauth-revoked",
    retries: 2,
    triggers: [{ event: linearOAuthRevokedEvent }],
  },
  async ({ event }) => {
    const { installationId } = event.data;
    if (!installationId) return { skipped: "no_installation_id" };

    const installation = await prisma.linearInstallation.findUnique({
      where: { id: installationId },
      select: { organizationId: true, connectedWith: true, accessToken: true },
    });
    // Removing the app from a workspace says nothing about an API key that has
    // taken its place since.
    if (installation?.connectedWith !== "oauth") {
      return { skipped: "no_oauth_installation" };
    }

    // Linear repeats a notice it could not deliver for hours, and the app may
    // have been connected again by then. So Linear is asked, and an outage is
    // tried again.
    const { organizationId, accessToken } = installation;
    const client = getLinearClient({ accessToken: decryptToken(accessToken) });
    if (await isAcceptedByLinear(client)) {
      return { skipped: "still_authorized" };
    }

    // An expired token is refused as well. Renewing it replaces it, which the
    // guard below sees.
    await getValidLinearAccessToken(organizationId).catch((error: unknown) => {
      if (!(error instanceof LinearReauthRequiredError)) throw error;
    });

    const { count } = await prisma.linearInstallation.deleteMany({
      where: { id: installationId, connectedWith: "oauth", accessToken },
    });
    if (count === 0) return { skipped: "connected_again" };

    return { deletedInstallation: installationId };
  },
);

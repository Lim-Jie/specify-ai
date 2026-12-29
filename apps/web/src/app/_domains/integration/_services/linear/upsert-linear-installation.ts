import { inngest } from "@/server/inngest";
import {
  buildEvent,
  linearInstallationConnectedEvent,
} from "@/server/inngest/events";
import { prisma } from "@workspace/db";

import type { LinearOrganizationSummary } from "./find-linear-organization";
import type { LinearOAuthTokenResponse } from "./linear-client";
import { LinearWorkspaceTakenError } from "./linear-errors";
import { encryptToken } from "./token-crypto";

/** What a person gave: the app's authorization, or an API key of their own. */
type LinearGrant =
  | { tokens: LinearOAuthTokenResponse }
  | { apiKey: string; keyOwnerName: string };

/**
 * Records the Installation for the Organization, or refreshes the Linear
 * organization and the tokens of one already recorded. One Installation per
 * Organization, so reconnecting to another Linear workspace overwrites the row
 * rather than adding a second one.
 *
 * Tokens are encrypted here rather than by the caller: a route that handled
 * them in clear would be one place too many for them to leak from.
 */
export async function upsertLinearInstallation(
  {
    organizationId,
    installedById,
    organization,
    grant,
  }: {
    organizationId: string;
    installedById: string;
    organization: LinearOrganizationSummary;
    grant: LinearGrant;
  },
  db: typeof prisma = prisma,
) {
  const installationColumns = {
    linearOrgId: organization.id,
    linearOrgName: organization.name,
    linearOrgUrlKey: organization.urlKey,
    ...getGrantColumns(grant),
    // A re-authorization is how an Installation Linear refused recovers.
    healthState: "connected",
    issueChecksPausedUntil: null,
    installedById,
  };

  const { id } = await db.linearInstallation
    .upsert({
      where: { organizationId },
      update: installationColumns,
      // A new connection has no Issue yet, so no change can be older than it.
      create: {
        organizationId,
        ...installationColumns,
        issuesSeenUntil: new Date(),
      },
      select: { id: true },
    })
    .catch(async (error: unknown) => {
      const owner = await db.linearInstallation.findUnique({
        where: { linearOrgId: organization.id },
        select: { organizationId: true },
      });
      if (owner && owner.organizationId !== organizationId) {
        throw new LinearWorkspaceTakenError();
      }
      throw error;
    });

  // What stopped the last writes was the connection just replaced.
  await db.projectLinearLink.updateMany({
    where: {
      linearInstallationId: id,
      linkHealthIssue: { in: ["missing_permission", "stale_team"] },
    },
    data: { linkHealthIssue: null },
  });

  // Fire-and-forget: the connection is saved whether or not the statuses that
  // waited for it can be sent now.
  await inngest
    .send(buildEvent(linearInstallationConnectedEvent, { installationId: id }))
    .catch((error: unknown) => {
      console.error(
        `[linear] linear/installation.connected not sent for ${id}:`,
        error,
      );
    });
}

function getGrantColumns(grant: LinearGrant) {
  if ("apiKey" in grant) {
    return {
      connectedWith: "api_key",
      keyOwnerName: grant.keyOwnerName,
      accessToken: encryptToken(grant.apiKey),
      refreshToken: null,
      // Linear tells nobody which permissions a key has.
      tokenScope: "",
      tokenExpiresAt: null,
    };
  }

  const { tokens } = grant;
  return {
    connectedWith: "oauth",
    keyOwnerName: null,
    accessToken: encryptToken(tokens.access_token),
    refreshToken: tokens.refresh_token
      ? encryptToken(tokens.refresh_token)
      : null,
    tokenScope: tokens.scope,
    tokenExpiresAt: tokens.expires_in
      ? new Date(Date.now() + tokens.expires_in * 1000)
      : null,
  };
}

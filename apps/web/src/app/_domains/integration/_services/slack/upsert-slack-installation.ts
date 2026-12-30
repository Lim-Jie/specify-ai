import { ConflictError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

import type { SlackGrant } from "./slack-client";
import { encryptSlackToken } from "./token-crypto";

type UpsertSlackInstallationArgs = {
  organizationId: string;
  installedById: string;
  grant: SlackGrant;
  connectionMethod: "oauth" | "bot_token";
};

/**
 * Records the Installation for the Organization, or replaces the one already
 * recorded: one Installation per Organization. The same workspace connected
 * again keeps its Project links and puts them back to work. Another workspace
 * drops them, with the messages to update: the channels and messages they name
 * exist only in the workspace that is gone.
 *
 * The bot token is encrypted here rather than by the caller: a route that
 * handled it in clear would be one place too many for it to leak from.
 */
export async function upsertSlackInstallation(
  {
    organizationId,
    installedById,
    grant,
    connectionMethod,
  }: UpsertSlackInstallationArgs,
  db: typeof prisma = prisma,
) {
  const installationColumns = {
    slackTeamId: grant.teamId,
    slackTeamName: grant.teamName,
    botToken: encryptSlackToken(grant.botToken),
    botUserId: grant.botUserId,
    scope: grant.scope,
    installedById,
    connectionMethod,
    healthState: "connected",
    healthIssue: null,
  };

  try {
    await db.$transaction(async (tx) => {
      const previous = await tx.slackInstallation.findUnique({
        where: { organizationId },
        select: { id: true, slackTeamId: true },
      });
      const previousLinks = { slackInstallationId: previous?.id };

      if (previous && previous.slackTeamId !== grant.teamId) {
        await tx.projectSlackLink.deleteMany({ where: previousLinks });
      } else if (previous) {
        await tx.projectSlackLink.updateMany({
          where: previousLinks,
          data: { linkHealthy: true, healthIssue: null },
        });
      }

      await tx.slackInstallation.upsert({
        where: { organizationId },
        update: installationColumns,
        create: { organizationId, ...installationColumns },
      });
    });
  } catch (error) {
    const takenBy = await db.slackInstallation.findFirst({
      where: {
        slackTeamId: grant.teamId,
        organizationId: { not: organizationId },
      },
      select: { id: true },
    });
    if (!takenBy) throw error;

    throw new ConflictError(
      "This Slack workspace is already connected to another organization. Disconnect it there first, or choose another workspace.",
    );
  }
}

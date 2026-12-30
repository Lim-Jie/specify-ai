import { rethrowSlackErrorAsDomainError } from "@/app/_domains/integration/_helpers/slack/rethrow-slack-error";
import { readSlackChannelId } from "@/app/_domains/integration/_helpers/slack/read-slack-channel-id";
import { getChannel } from "@/app/_domains/integration/_services/slack/slack-client";
import { updateSlackHealth } from "@/app/_domains/integration/_services/slack/update-slack-health";
import { BadRequestError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import { getSlackAccess } from "./get-slack-access";
import type { LinkSlackChannelInput } from "./link-slack-channel.schema";

export async function linkSlackChannel(
  { projectId, channel, userId }: LinkSlackChannelInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const { installation, botToken } = await getSlackAccess(
    {
      projectId,
      userId,
      deniedMessage: "Only owners and admins can set the Slack channel.",
    },
    db,
  );

  const channelId = readSlackChannelId(channel);
  if (!channelId) {
    throw new BadRequestError(
      "This is not a Slack channel. Paste the link of a channel, or its ID, such as C012AB3CD.",
    );
  }

  // Asked for every choice, so the name stored is Slack's own.
  const found = await getChannel({ botToken, channelId }).catch(
    async (error: unknown) => {
      await updateSlackHealth({ error, installation }, db);
      return rethrowSlackErrorAsDomainError(error);
    },
  );
  if (!found.name) {
    throw new BadRequestError("Choose a channel, not a direct message.");
  }
  if (found.isArchived) {
    throw new BadRequestError("This channel is archived. Choose another one.");
  }

  await db.projectSlackLink.upsert({
    where: { projectId },
    create: {
      projectId,
      slackInstallationId: installation.id,
      channelId: found.id,
      channelName: found.name,
    },
    // Changing the channel revalidates the link: a previously failing binding
    // may now point at a reachable channel, so the stale health failure clears.
    update: {
      channelId: found.id,
      channelName: found.name,
      linkHealthy: true,
      healthIssue: null,
    },
  });

  return { channelName: found.name };
}

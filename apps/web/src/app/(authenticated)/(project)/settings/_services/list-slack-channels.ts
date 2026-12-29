import { canSeePrivateSlackChannels } from "@/app/_domains/integration/_helpers/slack/build-slack-app-url";
import { rethrowSlackErrorAsDomainError } from "@/app/_domains/integration/_helpers/slack/rethrow-slack-error";
import { listChannels } from "@/app/_domains/integration/_services/slack/slack-client";
import { updateSlackHealth } from "@/app/_domains/integration/_services/slack/update-slack-health";
import { prisma } from "@workspace/db";
import { getSlackAccess } from "./get-slack-access";
import type { ListSlackChannelsInput } from "./list-slack-channels.schema";

/** The channels to choose from: a large workspace has more than it returns. */
export async function listSlackChannels(
  { projectId, userId }: ListSlackChannelsInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const { installation, botToken } = await getSlackAccess(
    {
      projectId,
      userId,
      deniedMessage: "Only owners and admins can choose the Slack channel.",
    },
    db,
  );
  // A connection made before this permission was asked for keeps working.
  const includesPrivate = canSeePrivateSlackChannels(installation.scope);

  try {
    const { channels, isComplete } = await listChannels({
      botToken,
      includePrivate: includesPrivate,
    });
    return { channels, isComplete, includesPrivate };
  } catch (error) {
    await updateSlackHealth({ error, installation }, db);
    return rethrowSlackErrorAsDomainError(error);
  }
}

export type ListSlackChannelsOutput = Awaited<
  ReturnType<typeof listSlackChannels>
>;

import { buildSlackTestMessage } from "@/app/_domains/integration/_helpers/slack/build-slack-test-message";
import { rethrowSlackErrorAsDomainError } from "@/app/_domains/integration/_helpers/slack/rethrow-slack-error";
import { sendSlackMessage } from "@/app/_domains/integration/_services/slack/send-slack-message";
import { postMessage } from "@/app/_domains/integration/_services/slack/slack-client";
import { updateSlackHealth } from "@/app/_domains/integration/_services/slack/update-slack-health";
import { NotFoundError } from "@/server/errors/domain-errors";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";
import { prisma } from "@workspace/db";
import { getSlackAccess } from "./get-slack-access";
import type { SendSlackTestMessageInput } from "./send-slack-test-message.schema";

/**
 * Posts a message to the Project's channel to prove that announcements arrive.
 * A channel marked as failing works again once one does.
 */
export async function sendSlackTestMessage(
  { projectId, userId }: SendSlackTestMessageInput & { userId: string },
  db: typeof prisma = prisma,
) {
  const { projectName, installation, botToken } = await getSlackAccess(
    {
      projectId,
      userId,
      deniedMessage: "Only owners and admins can send a test message.",
    },
    db,
  );

  const link = await db.projectSlackLink.findUnique({
    where: { projectId },
    select: { id: true, channelId: true, channelName: true },
  });
  if (!link) throw new NotFoundError("Choose a channel first.");

  try {
    await sendSlackMessage(
      buildSlackTestMessage({ projectName, baseUrl: getAuthBaseUrl() }),
      (form) => postMessage({ botToken, channel: link.channelId, ...form }),
    );
  } catch (error) {
    await updateSlackHealth({ error, installation, link }, db);
    return rethrowSlackErrorAsDomainError(error);
  }

  await db.projectSlackLink.updateMany({
    where: { id: link.id, channelId: link.channelId },
    data: { linkHealthy: true, healthIssue: null },
  });

  return { channelName: link.channelName };
}

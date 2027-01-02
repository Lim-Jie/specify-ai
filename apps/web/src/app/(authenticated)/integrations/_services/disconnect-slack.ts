import { auth } from "@/server/auth";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { revokeBotToken } from "@/app/_domains/integration/_services/slack/slack-client";
import { decryptSlackToken } from "@/app/_domains/integration/_services/slack/token-crypto";
import { prisma } from "@workspace/db";

export async function disconnectSlack(
  { headers, userId }: { headers: Headers; userId: string },
  db: typeof prisma = prisma,
) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });

  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }

  const membership = await db.member.findFirst({
    where: {
      organizationId: activeOrganization.id,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });

  if (!membership) {
    throw new ForbiddenError("Only owners and admins can disconnect Slack.");
  }

  const installation = await db.slackInstallation.findUnique({
    where: { organizationId: activeOrganization.id },
    select: { botToken: true, connectionMethod: true },
  });

  // A pasted token is its owner's: it may serve other tools, and only they
  // revoke it. A failure is logged and no more: the person could otherwise
  // never disconnect a token that Slack already refuses.
  if (installation && installation.connectionMethod !== "bot_token") {
    try {
      await revokeBotToken(decryptSlackToken(installation.botToken));
    } catch (error) {
      console.warn("[slack] revoke failed during disconnect:", error);
    }
  }

  // Deleting the installation cascades to project links and feedback messages.
  await db.slackInstallation.deleteMany({
    where: { organizationId: activeOrganization.id },
  });

  return { success: true };
}

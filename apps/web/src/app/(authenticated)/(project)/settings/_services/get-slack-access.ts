import {
  decryptSlackToken,
  isSlackTokenReadable,
} from "@/app/_domains/integration/_services/slack/token-crypto";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

type GetSlackAccessArgs = {
  projectId: string;
  userId: string;
  deniedMessage: string;
};

/**
 * The Slack connection of the Project's Organization, for an owner or an admin
 * of it. The Organization comes from the Project rather than from the active
 * one, so a User in several never reaches the channels of another.
 */
export async function getSlackAccess(
  { projectId, userId, deniedMessage }: GetSlackAccessArgs,
  db: typeof prisma = prisma,
) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { organizationId: true, name: true },
  });
  if (!project) throw new NotFoundError("Project not found.");

  const membership = await db.member.findFirst({
    where: {
      organizationId: project.organizationId,
      userId,
      role: { in: ["owner", "admin"] },
    },
  });
  if (!membership) throw new ForbiddenError(deniedMessage);

  const installation = await db.slackInstallation.findUnique({
    where: { organizationId: project.organizationId },
    select: { id: true, botToken: true, scope: true, healthState: true },
  });
  if (!installation) throw new NotFoundError("No Slack workspace connected.");

  if (
    installation.healthState !== "connected" ||
    !isSlackTokenReadable(installation.botToken)
  ) {
    throw new PreconditionFailedError(
      "Slack has to be reconnected on the Integrations page first.",
    );
  }

  return {
    projectName: project.name,
    installation,
    botToken: decryptSlackToken(installation.botToken),
  };
}

export type GetSlackAccessOutput = Awaited<ReturnType<typeof getSlackAccess>>;

import { findMissingSlackScopes } from "@/app/_domains/integration/_helpers/slack/build-slack-app-url";
import {
  classifySlackError,
  describeSlackError,
} from "@/app/_domains/integration/_helpers/slack/describe-slack-error";
import { rethrowSlackErrorAsDomainError } from "@/app/_domains/integration/_helpers/slack/rethrow-slack-error";
import { hasSlackIntegrationAccess } from "@/app/_domains/integration/_services/slack/has-slack-integration-access";
import { getTokenGrant } from "@/app/_domains/integration/_services/slack/slack-client";
import { SlackRequestError } from "@/app/_domains/integration/_services/slack/slack-request-error";
import { isSlackTokenStorageConfigured } from "@/app/_domains/integration/_services/slack/token-crypto";
import { upsertSlackInstallation } from "@/app/_domains/integration/_services/slack/upsert-slack-installation";
import { auth } from "@/server/auth";
import {
  BadRequestError,
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { CreateSlackConnectionInput } from "./create-slack-connection.schema";

/**
 * Connects the workspace of a pasted bot token, or puts a new token in the
 * place of one that stopped working. Slack is asked first: nothing is stored
 * for a token that cannot announce Feedback.
 */
export async function createSlackConnection(
  {
    botToken,
    headers,
    userId,
  }: CreateSlackConnectionInput & { headers: Headers; userId: string },
  db: typeof prisma = prisma,
) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });
  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }
  const organizationId = activeOrganization.id;

  const membership = await db.member.findFirst({
    where: { organizationId, userId, role: { in: ["owner", "admin"] } },
    select: { id: true },
  });
  if (!membership) {
    throw new ForbiddenError("Only owners and admins can connect Slack.");
  }

  if (!(await hasSlackIntegrationAccess(organizationId))) {
    throw new ForbiddenError("Slack is available on paid plans.");
  }
  if (!isSlackTokenStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set SLACK_TOKEN_ENCRYPTION_KEY or VOICE_TOKEN_ENCRYPTION_KEY on this server before you connect Slack.",
    );
  }

  const grant = await getTokenGrant(botToken).catch(rethrowRefusedToken);

  const missingScopes = findMissingSlackScopes(grant.scope);
  if (missingScopes.length > 0) {
    throw new BadRequestError(
      `The app lacks these permissions: ${missingScopes.join(", ")}. Add them in Slack under OAuth & Permissions, install the app again, then paste its token.`,
    );
  }

  await upsertSlackInstallation(
    {
      organizationId,
      installedById: membership.id,
      grant,
      connectionMethod: "bot_token",
    },
    db,
  );

  return { teamName: grant.teamName };
}

function rethrowRefusedToken(error: unknown): never {
  if (
    error instanceof SlackRequestError &&
    error.code !== null &&
    classifySlackError(error.code) === "connection"
  ) {
    // A token that never worked is most likely a slip in copying it.
    const remedy =
      error.code === "invalid_auth"
        ? "Copy the Bot User OAuth Token again."
        : "Install the app again in Slack, then copy its Bot User OAuth Token.";
    throw new BadRequestError(`${describeSlackError(error.code)} ${remedy}`, {
      cause: error,
    });
  }
  return rethrowSlackErrorAsDomainError(error);
}

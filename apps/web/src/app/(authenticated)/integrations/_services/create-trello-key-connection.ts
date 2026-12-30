import { deleteTrelloBoardWebhooks } from "@/app/_domains/integration/_services/trello/delete-trello-board-webhooks";
import { isTrelloTokenStorageConfigured } from "@/app/_domains/integration/_services/trello/token-crypto";
import { getAuthorizedMember } from "@/app/_domains/integration/_services/trello/trello-client";
import { upsertTrelloInstallation } from "@/app/_domains/integration/_services/trello/upsert-trello-installation";
import { auth } from "@/server/auth";
import {
  BadRequestError,
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { inngest } from "@/server/inngest";
import {
  buildEvent,
  trelloBoardsSyncRequestedEvent,
} from "@/server/inngest/events";
import { prisma } from "@workspace/db";
import type { CreateTrelloKeyConnectionInput } from "./create-trello-key-connection.schema";
import { toTrelloKeyError } from "./trello-key-errors";

/**
 * Connects Trello with an API key and a token a User pasted. Trello is asked
 * whose they are before anything is saved. Neither value is returned, logged
 * or put in an error.
 */
export async function createTrelloKeyConnection(
  {
    apiKey,
    token,
    headers,
    userId,
  }: CreateTrelloKeyConnectionInput & { headers: Headers; userId: string },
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
    throw new ForbiddenError("Only owners and admins can connect Trello.");
  }

  if (!isTrelloTokenStorageConfigured()) {
    throw new PreconditionFailedError(
      "This server cannot store a Trello connection yet. Set VOICE_TOKEN_ENCRYPTION_KEY in its environment, then restart it.",
    );
  }

  const member = await getAuthorizedMember({ apiKey, token }).catch(
    (error: unknown) => {
      throw toTrelloKeyError(error, token);
    },
  );

  const previous = await db.trelloInstallation.findUnique({
    where: { organizationId },
    select: {
      healthState: true,
      projectLinks: {
        where: { webhookId: { not: null } },
        select: { webhookId: true },
      },
    },
  });
  // An API key has no webhook, so those of a working OAuth connection go
  // before its grant is overwritten.
  if (previous?.healthState === "connected") {
    await deleteTrelloBoardWebhooks(
      organizationId,
      previous.projectLinks.flatMap((link) => link.webhookId ?? []),
    );
  }

  const installation = await upsertTrelloInstallation({
    organizationId,
    installedById: membership.id,
    member,
    tokens: { apiKey, token },
  });

  // Boards linked before are looked at now rather than within the minute. The
  // schedule makes up for a queue that is down.
  try {
    await inngest.send(
      buildEvent(trelloBoardsSyncRequestedEvent, {
        installationId: installation.id,
      }),
    );
  } catch (error) {
    console.error("[trello] could not ask for a first look", error);
  }

  return { memberDisplayName: member.fullName || member.username };
}

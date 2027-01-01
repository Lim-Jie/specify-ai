import { inngest } from "@/server/inngest";
import {
  buildEvent,
  trelloInstallationConnectedEvent,
} from "@/server/inngest/events";
import { prisma } from "@workspace/db";

import type {
  TrelloKeyAccess,
  TrelloMember,
  TrelloTokenResponse,
} from "./trello-client";
import { encryptToken } from "./token-crypto";

/**
 * Records the Installation for the Organization, or refreshes the member and
 * the tokens of one already recorded. One Installation per Organization, so
 * reconnecting overwrites the row rather than adding a second one, and Project
 * links survive untouched.
 *
 * Tokens are encrypted here rather than by the caller: a route that handled
 * them in clear would be one place too many for them to leak from.
 */
export async function upsertTrelloInstallation({
  organizationId,
  installedById,
  member,
  tokens,
}: {
  organizationId: string;
  installedById: string;
  member: TrelloMember;
  /** What Atlassian issued, or the API key and token a User pasted. */
  tokens: TrelloTokenResponse | TrelloKeyAccess;
}) {
  const installationColumns = {
    trelloMemberId: member.id,
    memberDisplayName: member.fullName || member.username,
    ...("apiKey" in tokens ? keyColumns(tokens) : oauthColumns(tokens)),
    healthState: "connected",
    // Reconnecting re-arms the Reconnect required email for the next refusal.
    reconnectNotifiedAt: null,
    installedById,
  };

  // Trello deletes a webhook with the grant that registered it, so the ones of
  // the previous connection are not counted on. The board sync registers new
  // ones where they can be received, and looks at the boards itself elsewhere.
  await prisma.projectTrelloLink.updateMany({
    where: { trelloInstallation: { organizationId }, webhookId: { not: null } },
    data: { webhookId: null, watchedSince: null },
  });

  const { id } = await prisma.trelloInstallation.upsert({
    where: { organizationId },
    update: installationColumns,
    create: { organizationId, ...installationColumns },
    select: { id: true },
  });

  // The connection is saved whether or not the Statuses that waited for it can
  // be sent now.
  await inngest
    .send(buildEvent(trelloInstallationConnectedEvent, { installationId: id }))
    .catch((error: unknown) => {
      console.error(
        `[trello] trello/installation.connected not sent for ${id}:`,
        error,
      );
    });

  return { id };
}

function oauthColumns(tokens: TrelloTokenResponse) {
  return {
    connectionMethod: "oauth",
    apiKey: null,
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

function keyColumns({ apiKey, token }: TrelloKeyAccess) {
  return {
    connectionMethod: "api_key",
    apiKey: encryptToken(apiKey),
    accessToken: encryptToken(token),
    refreshToken: null,
    // What the link that makes the token asks for.
    tokenScope: "read,write",
    // The token says nothing of its end: only a refused call can tell.
    tokenExpiresAt: null,
  };
}

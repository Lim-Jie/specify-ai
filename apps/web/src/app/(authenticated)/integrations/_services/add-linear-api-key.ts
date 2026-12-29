import { getLinearWorkspace } from "@/app/_domains/integration/_services/linear/get-linear-workspace";
import { isTokenStorageConfigured } from "@/app/_domains/integration/_services/linear/token-crypto";
import { upsertLinearInstallation } from "@/app/_domains/integration/_services/linear/upsert-linear-installation";
import { auth } from "@/server/auth";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import type { AddLinearApiKeyInput } from "./add-linear-api-key.schema";

/**
 * Connects the active Organization to Linear with a person's own API key, or
 * replaces the key of a connection. Nothing is saved before Linear has said
 * which workspace the key opens.
 */
export async function addLinearApiKey(
  {
    apiKey,
    headers,
    userId,
  }: AddLinearApiKeyInput & { headers: Headers; userId: string },
  db: typeof prisma = prisma,
) {
  const activeOrganization = await auth.api.getFullOrganization({ headers });

  if (!activeOrganization) {
    throw new BadRequestError("No active organization.");
  }

  const member = await db.member.findFirst({
    where: {
      organizationId: activeOrganization.id,
      userId,
      role: { in: ["owner", "admin"] },
    },
    select: { id: true },
  });

  if (!member) {
    throw new ForbiddenError("Only owners and admins can connect Linear.");
  }

  if (!isTokenStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set LINEAR_TOKEN_ENCRYPTION_KEY or VOICE_TOKEN_ENCRYPTION_KEY on this server before you connect Linear.",
    );
  }

  const { organization, keyOwnerName } = await getLinearWorkspace(apiKey);

  // The linked teams belong to the workspace connected now, so another one
  // starts from a clean connection rather than with links to nothing.
  const connected = await db.linearInstallation.findUnique({
    where: { organizationId: activeOrganization.id },
    select: { linearOrgId: true, linearOrgName: true },
  });
  if (connected && connected.linearOrgId !== organization.id) {
    throw new ConflictError(
      `This API key opens the workspace ${organization.name}, but ${connected.linearOrgName} is connected. Disconnect Linear first to change the workspace.`,
    );
  }

  await upsertLinearInstallation(
    {
      organizationId: activeOrganization.id,
      installedById: member.id,
      organization,
      grant: { apiKey, keyOwnerName },
    },
    db,
  );

  return { workspaceName: organization.name };
}

import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import { decideAiConnection } from "../_helpers/decide-ai-connection";

type GetAiConnectionInUseInput = {
  organizationId: string;
  /** What it would run on if it had Claude alone, for Claude's own settings. */
  isClaudeOnly?: boolean;
};

/**
 * What the assistant of the Organization runs on, with its row, or null for the
 * voice server's own key. The row holds a key's ciphertext: for services only.
 */
export async function getAiConnectionInUse(
  { organizationId, isClaudeOnly = false }: GetAiConnectionInUseInput,
  db: Pick<typeof prisma, "organization"> = prisma,
) {
  const organization = await db.organization.findUnique({
    where: { id: organizationId },
    select: {
      aiConnectionInUse: true,
      claudeSubscriptionRemovedAt: true,
      aiConnections: {
        select: {
          kind: true,
          provider: true,
          createdAt: true,
          ciphertext: true,
          baseUrl: true,
          model: true,
        },
      },
    },
  });

  const stored = organization?.aiConnections ?? [];
  return decideAiConnection({
    chosen: organization?.aiConnectionInUse ?? null,
    stored: isClaudeOnly
      ? stored.filter(({ provider }) => provider === "anthropic")
      : stored,
    isLocalInstance: isLocalInstance(),
    isClaudeSubscriptionRemoved: Boolean(
      organization?.claudeSubscriptionRemovedAt,
    ),
  });
}

export type GetAiConnectionInUseOutput = Awaited<
  ReturnType<typeof getAiConnectionInUse>
>;

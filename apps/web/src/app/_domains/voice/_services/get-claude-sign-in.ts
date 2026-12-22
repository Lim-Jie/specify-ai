import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import { decideClaudeSignIn } from "../_helpers/decide-claude-sign-in";

/** What the voice assistant of the Organization signs in to Claude with. */
export async function getClaudeSignIn(
  { organizationId }: { organizationId: string },
  db: Pick<typeof prisma, "anthropicApiKey" | "organization"> = prisma,
) {
  const [key, organization] = await Promise.all([
    db.anthropicApiKey.findUnique({
      where: { organizationId },
      select: { organizationId: true },
    }),
    db.organization.findUnique({
      where: { id: organizationId },
      select: { claudeSubscriptionRemovedAt: true },
    }),
  ]);

  return decideClaudeSignIn({
    hasApiKey: Boolean(key),
    isLocalInstance: isLocalInstance(),
    isSubscriptionRemoved: Boolean(organization?.claudeSubscriptionRemovedAt),
  });
}

export type GetClaudeSignInOutput = Awaited<ReturnType<typeof getClaudeSignIn>>;

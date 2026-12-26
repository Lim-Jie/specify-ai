import { BadRequestError, ConflictError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import {
  GITHUB_ITEM_URL_NOTICE,
  parseGitHubItemUrl,
} from "../_helpers/github-item";
import type { UpsertFeedbackLinkInput } from "./upsert-feedback-link.schema";

const PROVIDER = "github";
// Every list of Feedback carries the links, so one comment cannot hold any number.
// It bounds a list, not a quota: links added at the same moment may pass it.
const MAX_LINKS = 20;

/**
 * Attaches a GitHub issue or pull request to a Feedback. Attaching the same one
 * again keeps the one link, under the address given last. The caller has
 * already checked that it may change the Feedback.
 */
export async function upsertFeedbackLink(
  { feedbackId, url }: UpsertFeedbackLinkInput & { feedbackId: string },
  db: typeof prisma = prisma,
) {
  const item = parseGitHubItemUrl(url);
  if (!item) {
    throw new BadRequestError(GITHUB_ITEM_URL_NOTICE);
  }

  const identity = { feedbackId, provider: PROVIDER, itemKey: item.key };
  const otherLinks = await db.feedbackLink.count({
    where: { feedbackId, NOT: identity },
  });
  if (otherLinks >= MAX_LINKS) {
    throw new ConflictError(`A comment holds up to ${MAX_LINKS} links.`);
  }

  return db.feedbackLink.upsert({
    where: { feedbackId_provider_itemKey: identity },
    create: { ...identity, url: item.url },
    update: { url: item.url },
    select: { provider: true, url: true },
  });
}

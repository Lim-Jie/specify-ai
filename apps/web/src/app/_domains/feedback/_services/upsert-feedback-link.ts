import { BadRequestError, ConflictError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";
import {
  FEEDBACK_LINK_URL_NOTICE,
  parseFeedbackLinkUrl,
} from "../_helpers/feedback-link-item";
import { isJiraSite } from "../_helpers/jira-issue";

// Every list of Feedback carries the links, so one comment cannot hold any number.
// It bounds a list, not a quota: links added at the same moment may pass it.
const MAX_LINKS = 20;

/**
 * Attaches a GitHub issue or pull request, or a Jira issue, to a Feedback.
 * Attaching the same one again keeps the one link, under the address given
 * last. The caller has already checked that it may change the Feedback.
 */
export async function upsertFeedbackLink(
  { feedbackId, url }: { feedbackId: string; url: string },
  db: typeof prisma = prisma,
) {
  const item = parseFeedbackLinkUrl(url);
  if (
    !item ||
    (item.provider === "jira" &&
      !(await isJiraSiteOfFeedback({ feedbackId, site: item.site }, db)))
  ) {
    throw new BadRequestError(FEEDBACK_LINK_URL_NOTICE);
  }

  const identity = { feedbackId, provider: item.provider, itemKey: item.key };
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

/** Reads the connected site only for a host that is not Atlassian's own. */
async function isJiraSiteOfFeedback(
  { feedbackId, site }: { feedbackId: string; site: string },
  db: typeof prisma,
) {
  if (isJiraSite(site, null)) return true;

  const installation = await db.jiraInstallation.findFirst({
    where: {
      organization: {
        projects: { some: { feedback: { some: { id: feedbackId } } } },
      },
    },
    select: { siteUrl: true },
  });
  return isJiraSite(site, installation?.siteUrl ?? null);
}

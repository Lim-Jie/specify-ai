import { feedbackReferenceWhere } from "@/app/_domains/feedback";
import { upsertFeedbackLink } from "@/app/_domains/feedback/_services/upsert-feedback-link";
import { NotFoundError } from "@/server/errors/domain-errors";
import { prisma } from "@workspace/db";

type AddFeedbackLinkInput = {
  /** The Feedback's id, or its ticket ID such as `ACM-12`. */
  feedbackId: string;
  url: string;
  /** The projects the Agent token's Organization owns: the write's whole scope. */
  organizationProjects: Array<{ id: string }>;
};

/**
 * Attaches a GitHub issue or pull request, or a Jira issue, to a Feedback on
 * behalf of an Agent token. The dashboard has its own `addFeedbackLink`, which
 * authorizes on Membership of the Feedback's Organization.
 */
export async function addFeedbackLink(
  { feedbackId, url, organizationProjects }: AddFeedbackLinkInput,
  db: typeof prisma = prisma,
) {
  const matches = await db.feedback.findMany({
    where: {
      ...feedbackReferenceWhere(feedbackId),
      projectId: { in: organizationProjects.map((p) => p.id) },
    },
    select: { id: true },
    // Two answers mean a ticket ID whose prefix two Projects share.
    take: 2,
  });

  const feedback = matches.length === 1 ? matches[0] : undefined;
  if (!feedback) {
    // No period: this copy is the published agent API contract.
    throw new NotFoundError("Feedback not found");
  }

  const link = await upsertFeedbackLink({ feedbackId: feedback.id, url }, db);
  return { feedbackId: feedback.id, ...link };
}

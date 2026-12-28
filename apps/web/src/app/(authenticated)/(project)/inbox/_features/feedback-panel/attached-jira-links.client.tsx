"use client";

import { readJiraIssues } from "@/app/_domains/feedback/_helpers/jira-issue";
import { useFeedbackLinkMutations } from "@/app/_domains/feedback/feedback-links/use-feedback-link-mutations";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import { AttachedLinkRow } from "./attached-link-row.client";

type AttachedJiraLinksProps = Parameters<typeof readJiraIssues>[0] & {
  feedbackId: string;
};

/** The Jira issues attached to a Feedback. */
export function AttachedJiraLinks({
  feedbackId,
  jiraIssueLink,
  links,
}: AttachedJiraLinksProps) {
  const { deleteLink } = useFeedbackLinkMutations();

  return readJiraIssues({ jiraIssueLink, links }).map(
    ({ linkId, label, url }) =>
      // The mirrored Issue has its own badge above.
      linkId === null ? null : (
        <AttachedLinkRow
          key={linkId}
          icon={<JiraIcon className="size-3.5 shrink-0" />}
          name={<span className="truncate">{label}</span>}
          url={url}
          label={`Jira issue ${label}`}
          disabled={deleteLink.isPending}
          onRemove={() => deleteLink.mutate({ feedbackId, linkId })}
        />
      ),
  );
}

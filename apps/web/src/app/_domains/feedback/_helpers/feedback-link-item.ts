import { z } from "zod";
import { parseGitHubItemUrl } from "./github-item";
import { parseJiraIssueUrl } from "./jira-issue";

export const FEEDBACK_LINK_URL_NOTICE =
  "Enter the address of a GitHub issue or pull request, such as https://github.com/acme/web/pull/12, or of a Jira issue, such as https://acme.atlassian.net/browse/PAY-12.";

/** What an address names in the tools a Feedback can be linked to, or null. */
export function parseFeedbackLinkUrl(address: string) {
  const gitHubItem = parseGitHubItemUrl(address);
  if (gitHubItem) return { provider: "github" as const, ...gitHubItem };

  const jiraIssue = parseJiraIssueUrl(address);
  return jiraIssue && { provider: "jira" as const, ...jiraIssue };
}

export const FeedbackLinkUrlSchema = z
  .string({ error: FEEDBACK_LINK_URL_NOTICE })
  .trim()
  .refine((address) => parseFeedbackLinkUrl(address) !== null, {
    error: FEEDBACK_LINK_URL_NOTICE,
  });

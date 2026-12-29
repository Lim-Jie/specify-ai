import { readGitHubItems } from "./github-item";
import { readJiraIssues } from "./jira-issue";

export type LinkedService = "github" | "jira" | "linear" | "trello";

type LinkedItem = {
  service: LinkedService;
  /** Unique within the Feedback. */
  key: string;
  url: string;
  label: string;
  /** The service and the kind, null when the label already says them. */
  kind: string | null;
};

type FeedbackLinks = Parameters<typeof readGitHubItems>[0] &
  Parameters<typeof readJiraIssues>[0] & {
    linearIssueLink: { issueIdentifier: string; issueUrl: string } | null;
    trelloIssueLink: { cardUrl: string; archived: boolean } | null;
  };

/**
 * What a Feedback is linked to in other services, mirrored and attached alike.
 * The addresses of the mirrored ones are stored as the service gave them, so
 * one that is not a web address is left out.
 */
export function readLinkedItems(feedback: FeedbackLinks) {
  const { linearIssueLink, trelloIssueLink } = feedback;
  const items: LinkedItem[] = [
    ...readGitHubItems(feedback).map(({ key, url, label, kind }) => ({
      service: "github" as const,
      key,
      url,
      label,
      kind: `GitHub ${kind}`,
    })),
    ...readJiraIssues(feedback).map(({ key, url, label }) => ({
      service: "jira" as const,
      key,
      url,
      label,
      kind: "Jira issue",
    })),
  ];

  if (linearIssueLink) {
    items.push({
      service: "linear",
      key: "linear",
      url: linearIssueLink.issueUrl,
      label: linearIssueLink.issueIdentifier,
      kind: "Linear issue",
    });
  }
  if (trelloIssueLink) {
    items.push({
      service: "trello",
      key: "trello",
      url: trelloIssueLink.cardUrl,
      label: trelloIssueLink.archived ? "Archived Trello card" : "Trello card",
      kind: null,
    });
  }

  return items.filter((item) => isWebAddress(item.url));
}

const MAX_CIRCLES = 3;

/**
 * One circle per service, three at most. `restCount` is how many links have no
 * circle of their own: those of a fourth service, and a second one to the same.
 */
export function stackLinkedItems(items: LinkedItem[]) {
  const services = [...new Set(items.map((item) => item.service))];
  const circles = services.slice(0, MAX_CIRCLES);
  return { services, circles, restCount: items.length - circles.length };
}

function isWebAddress(address: string) {
  if (!URL.canParse(address)) return false;
  const { protocol } = new URL(address);
  return protocol === "https:" || protocol === "http:";
}

// A host name, `/browse/` and an issue key, and nothing before or after them but
// what a browser adds when it copies the address. No sign-in and no port: a
// Jira Cloud address has neither. A project key has 10 characters unless an
// admin raised the limit, and some sites have underscores in theirs.
const JIRA_ISSUE_URL =
  /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)\/browse\/([a-z][a-z0-9_]{1,31}-[1-9]\d{0,9})\/?(?:[?#]\S*)?$/i;

const ATLASSIAN_SITE = /^[a-z0-9-]+\.atlassian\.net$/;

/**
 * The Jira issue an address names, or null when it names anything else. `url`
 * is rebuilt from the parts: it is the only address to store or to open. Any
 * host can pass here, so whoever stores one asks {@link isJiraSite} as well.
 */
export function parseJiraIssueUrl(address: string) {
  const [, host, issueKey] = JIRA_ISSUE_URL.exec(address) ?? [];
  if (!host || !issueKey) return null;

  const site = host.toLowerCase();
  // Jira writes its keys in capitals and opens them in any case.
  const label = issueKey.toUpperCase();
  return {
    url: `https://${site}/browse/${label}`,
    label,
    site,
    key: `${site}/${label}`.toLowerCase(),
  };
}

/**
 * Whether a host is a Jira site: any that Atlassian hosts, or the one the
 * Organization connected, which can have a domain of its own.
 */
export function isJiraSite(site: string, connectedSiteUrl: string | null) {
  if (ATLASSIAN_SITE.test(site)) return true;
  if (!connectedSiteUrl || !URL.canParse(connectedSiteUrl)) return false;

  const connected = new URL(connectedSiteUrl);
  return connected.protocol === "https:" && connected.host === site;
}

type FeedbackJiraLinks = {
  /** The Issue the Jira Tracker mirrors the Feedback into. */
  jiraIssueLink: { issueKey: string; issueUrl: string } | null;
  links: Array<{ id: string; provider: string; url: string }>;
};

/**
 * The Jira issues of a Feedback, each once: its mirrored Issue first, then the
 * attached ones. `linkId` is null for the mirrored Issue, which only the
 * Tracker removes.
 */
export function readJiraIssues({ jiraIssueLink, links }: FeedbackJiraLinks) {
  const mirrored = jiraIssueLink && {
    key: parseJiraIssueUrl(jiraIssueLink.issueUrl)?.key ?? "mirrored",
    label: jiraIssueLink.issueKey,
    url: jiraIssueLink.issueUrl,
    linkId: null,
  };

  const attached = links.flatMap(({ id, provider, url }) => {
    const issue = provider === "jira" ? parseJiraIssueUrl(url) : null;
    if (!issue || issue.key === mirrored?.key) return [];
    return [{ key: issue.key, label: issue.label, url: issue.url, linkId: id }];
  });

  return mirrored ? [mirrored, ...attached] : attached;
}

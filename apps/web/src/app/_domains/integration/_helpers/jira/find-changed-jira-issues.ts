type MirroredIssue = {
  issueId: string;
  issueKey: string;
  issueStatusCategory: string;
  createdAt: Date;
};

type IssueInJira = {
  id: string;
  key: string;
  statusCategory: string;
  updatedAt: Date;
};

type FindChangedJiraIssuesInput<T extends MirroredIssue> = {
  /** The Issue links whose issues were asked for. */
  links: T[];
  issues: IssueInJira[];
  /** Issues Jira failed to read this time, which says nothing about them. */
  unreadIds: string[];
  /** When this server began to watch: see `issueChangesSince`. */
  since: Date;
};

/**
 * Compares the mirrored issues with what Jira shows now: `changed` differ from
 * the state recorded here, `absent` were asked for and left out of the answer.
 */
export function findChangedJiraIssues<T extends MirroredIssue>({
  links,
  issues,
  unreadIds,
  since,
}: FindChangedJiraIssuesInput<T>) {
  const issuesById = new Map(issues.map((issue) => [issue.id, issue]));
  const unread = new Set(unreadIds);
  const changed: T[] = [];
  const absent: T[] = [];

  for (const link of links) {
    const issue = issuesById.get(link.issueId);
    if (!issue) {
      if (!unread.has(link.issueId)) absent.push(link);
      continue;
    }

    const differs =
      issue.statusCategory !== link.issueStatusCategory ||
      issue.key !== link.issueKey;
    // An issue linked since then has no older difference to leave alone.
    const isRecent = link.createdAt >= since || issue.updatedAt >= since;
    if (differs && isRecent) changed.push(link);
  }

  return { changed, absent };
}

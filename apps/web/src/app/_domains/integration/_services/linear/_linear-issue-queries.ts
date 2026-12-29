import type { LinearClient } from "@linear/sdk";
import { LinearRequestError } from "./linear-request-error";

// The most Linear puts in one page.
const PAGE_SIZE = 250;
// A thousand changed issues in one look: more wait for the next one.
const PAGES_PER_LOOK = 4;

/** An issue as the scheduled look reads it: its place, never its text. */
export type ObservedLinearIssue = {
  id: string;
  updatedAt: string;
  trashed: boolean | null;
  state: { id: string; type: string };
};

type ChangesAnswer = {
  issues: {
    nodes: ObservedLinearIssue[];
    pageInfo: { hasPreviousPage: boolean; endCursor: string | null };
  };
};

type LinkedIssuesAnswer = {
  issues: { nodes: ObservedLinearIssue[] };
  teams: { nodes: { id: string }[] };
};

// `last` answers the oldest change first, so stopping early loses nothing: the
// next look goes on from the newest one read.
const CHANGES_QUERY = `query LinearChanges($since: DateTimeOrDuration!, $before: String) {
  issues(filter: { updatedAt: { gte: $since } }, last: ${PAGE_SIZE}, before: $before, orderBy: updatedAt, includeArchived: true) {
    nodes { id updatedAt trashed state { id type } }
    pageInfo { hasPreviousPage endCursor }
  }
}`;

const LINKED_ISSUES_QUERY = `query LinkedLinearIssues($issueIds: [ID!]!, $teamIds: [ID!]!) {
  issues(filter: { id: { in: $issueIds } }, first: ${PAGE_SIZE}, includeArchived: true) {
    nodes { id updatedAt trashed state { id type } }
  }
  teams(filter: { id: { in: $teamIds } }, first: ${PAGE_SIZE}) { nodes { id } }
}`;

/** Every issue of the workspace that changed since then, one request a page. */
export async function listChangedLinearIssues(
  client: LinearClient,
  since: Date,
): Promise<ObservedLinearIssue[]> {
  const issues: ObservedLinearIssue[] = [];
  let before: string | null = null;

  for (let page = 0; page < PAGES_PER_LOOK; page++) {
    const answer: ChangesAnswer = await request<ChangesAnswer>(
      client,
      CHANGES_QUERY,
      { since: since.toISOString(), before },
    );
    const { nodes, pageInfo } = answer.issues;
    issues.push(...nodes);
    if (!pageInfo.hasPreviousPage || !pageInfo.endCursor) break;
    before = pageInfo.endCursor;
  }

  return issues;
}

/**
 * Reads these issues, 250 a request, and which of their teams the connection
 * can still see: an issue is only gone when its team answers without it.
 */
export async function listLinkedLinearIssues(
  client: LinearClient,
  links: { issueId: string; teamId: string }[],
) {
  const issues: ObservedLinearIssue[] = [];
  const visibleTeamIds = new Set<string>();

  for (let start = 0; start < links.length; start += PAGE_SIZE) {
    const page = links.slice(start, start + PAGE_SIZE);
    const answer = await request<LinkedIssuesAnswer>(
      client,
      LINKED_ISSUES_QUERY,
      {
        issueIds: page.map(({ issueId }) => issueId),
        teamIds: [...new Set(page.map(({ teamId }) => teamId))],
      },
    );
    issues.push(...answer.issues.nodes);
    for (const { id } of answer.teams.nodes) visibleTeamIds.add(id);
  }

  return { issues, visibleTeamIds };
}

async function request<Answer>(
  client: LinearClient,
  query: string,
  variables: Record<string, unknown>,
): Promise<Answer> {
  const { data } = await client.client.rawRequest<
    Answer,
    Record<string, unknown>
  >(query, variables);
  if (!data) throw new LinearRequestError("Linear answered without data.");
  return data;
}

/**
 * A Linear that keeps its workspace in memory and answers `api.linear.app` the
 * way the real one does: the header an API key is sent in, the errors a key
 * meets, and the pages of issues with the oldest change first.
 *
 * Test-only module: nothing under `src/` imports it at runtime. It is reached
 * by replacing `fetch`, so no setting can point the product at another Linear.
 */

type Permission = "read" | "createIssues";

type ApiKey = {
  ownerName: string;
  permissions: Permission[];
  /** The teams the key is limited to; absent for every team. */
  teamIds?: string[];
};

type WorkflowState = { id: string; name: string; type: string; color: string };

type Team = {
  id: string;
  key: string;
  name: string;
  /** In the order of the board. */
  states: WorkflowState[];
  labels: { id: string; name: string; color: string }[];
};

type Issue = {
  id: string;
  identifier: string;
  url: string;
  title: string;
  description: string;
  teamId: string;
  stateId: string;
  trashed: boolean | null;
  updatedAt: string;
};

type Variables = {
  id?: string;
  since?: string;
  before?: string | null;
  issueIds?: string[];
  teamIds?: string[];
  input?: {
    teamId?: string;
    title?: string;
    description?: string;
    stateId?: string;
  };
};

type LinearApiDoubleOptions = {
  workspace: { id: string; name: string; urlKey: string };
  teams: Team[];
  apiKeys: Record<string, ApiKey>;
  /** How many issues Linear puts in one page. */
  pageSize?: number;
};

// Word for word what Linear answered to a made-up key.
const NOT_AUTHENTICATED = {
  message: "Authentication required, not authenticated",
  extensions: {
    type: "authentication error",
    code: "AUTHENTICATION_ERROR",
    statusCode: 401,
    userError: true,
    userPresentableMessage:
      "You need to authenticate to access this operation.",
    meta: {},
    http: { status: 401 },
  },
};

// Linear documents that permissions exist, not what it answers without one: the
// type is the SDK's, the words are ours.
const FORBIDDEN = {
  message: "Forbidden",
  extensions: { type: "forbidden", code: "FORBIDDEN", statusCode: 403 },
};

const RATELIMITED = {
  message: "Rate limit exceeded",
  extensions: { type: "ratelimited", code: "RATELIMITED", statusCode: 429 },
};

const NO_MORE_PAGES = {
  hasNextPage: false,
  hasPreviousPage: false,
  startCursor: null,
  endCursor: null,
};

class Refusal extends Error {
  readonly graphqlError: object;
  readonly status: number;
  constructor(graphqlError: object, status: number) {
    super("refused");
    this.graphqlError = graphqlError;
    this.status = status;
  }
}

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`The double has no ${what}.`);
  return value;
}

function notFound(entity: string) {
  return new Refusal(
    {
      message: `Entity not found: ${entity}`,
      extensions: {
        type: "invalid input",
        code: "INPUT_ERROR",
        statusCode: 400,
        userError: true,
        userPresentableMessage: `Entity not found: ${entity}`,
      },
    },
    400,
  );
}

export function createLinearApiDouble({
  workspace,
  teams,
  apiKeys,
  pageSize = 250,
}: LinearApiDoubleOptions) {
  const issues = new Map<string, Issue>();
  const keys = new Map(Object.entries(apiKeys));
  /** The name of every operation that arrived, in order. */
  const operations: string[] = [];
  let failure: "unreachable" | { retryAfterSeconds: number } | null = null;

  const states = teams.flatMap((team) => team.states);
  const findState = (id: string | undefined) =>
    required(
      states.find((state) => state.id === id),
      `state ${id}`,
    );
  const findIssue = (id: string) => required(issues.get(id), `issue ${id}`);

  function readTeam(id: string | undefined, key: ApiKey) {
    const team = teams.find((candidate) => candidate.id === id);
    if (!team || !canSee(team.id, key)) throw notFound("Team");
    return team;
  }

  function readIssue(id: string | undefined, key: ApiKey) {
    const issue = id ? issues.get(id) : undefined;
    if (!issue || !canSee(issue.teamId, key)) throw notFound("Issue");
    return issue;
  }

  function toAnswer(issue: Issue) {
    const { id, type } = findState(issue.stateId);
    return {
      ...issue,
      state: { id, type },
      reactions: [],
      sharedAccess: { sharedWithUsers: [] },
    };
  }

  function update(issue: Issue, change: Partial<Issue>) {
    Object.assign(issue, change, { updatedAt: new Date().toISOString() });
  }

  const visibleIssues = (key: ApiKey) =>
    [...issues.values()].filter(({ teamId }) => canSee(teamId, key));

  const answers: Record<string, (key: ApiKey, variables: Variables) => object> =
    {
      LinearWorkspace: (key) => ({
        viewer: { name: key.ownerName },
        organization: workspace,
      }),
      viewer: (key) => ({ viewer: { id: "user_1", name: key.ownerName } }),
      teams: (key) => ({
        teams: {
          nodes: teams.filter(({ id }) => canSee(id, key)),
          pageInfo: NO_MORE_PAGES,
        },
      }),
      team: (key, { id }) => ({ team: readTeam(id, key) }),
      team_states: (key, { id }) => ({
        team: {
          states: {
            // Not in the order of the board: Linear promises none.
            nodes: readTeam(id, key)
              .states.map((state, position) => ({ ...state, position }))
              .reverse(),
            pageInfo: NO_MORE_PAGES,
          },
        },
      }),
      team_labels: (key, { id }) => ({
        team: {
          labels: { nodes: readTeam(id, key).labels, pageInfo: NO_MORE_PAGES },
        },
      }),
      issue: (key, { id }) => ({ issue: toAnswer(readIssue(id, key)) }),
      workflowState: (_, { id }) => ({ workflowState: findState(id) }),
      createIssue: (key, { input = {} }) => {
        const team = readTeam(input.teamId, key);
        const number = issues.size + 1;
        const identifier = `${team.key}-${number}`;
        const issue: Issue = {
          id: `issue_${number}`,
          identifier,
          url: `https://linear.app/${workspace.urlKey}/issue/${identifier}`,
          title: input.title ?? "",
          description: input.description ?? "",
          teamId: team.id,
          stateId: input.stateId ?? required(team.states[0], "state").id,
          trashed: null,
          updatedAt: new Date().toISOString(),
        };
        issues.set(issue.id, issue);
        return {
          issueCreate: {
            success: true,
            lastSyncId: 1,
            issue: { id: issue.id },
          },
        };
      },
      updateIssue: (key, { id, input = {} }) => {
        const issue = readIssue(id, key);
        update(issue, { stateId: input.stateId ?? issue.stateId });
        return {
          issueUpdate: {
            success: true,
            lastSyncId: 1,
            issue: { id: issue.id },
          },
        };
      },
      LinearChanges: (key, { since = "", before }) => {
        const changed = visibleIssues(key)
          .filter(({ updatedAt }) => updatedAt >= since)
          .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
        const start = before ? Number(before) : 0;
        const end = start + pageSize;
        return {
          issues: {
            nodes: changed.slice(start, end).map(toAnswer),
            pageInfo: {
              hasPreviousPage: end < changed.length,
              endCursor: String(end),
            },
          },
        };
      },
      LinkedLinearIssues: (key, { issueIds = [], teamIds = [] }) => ({
        issues: {
          nodes: visibleIssues(key)
            .filter(({ id }) => issueIds.includes(id))
            .map(toAnswer),
        },
        teams: {
          nodes: teams.filter(
            ({ id }) => teamIds.includes(id) && canSee(id, key),
          ),
        },
      }),
    };

  function answer(authorization: string | null, body: string): Response {
    const { query, variables } = JSON.parse(body) as {
      query: string;
      variables?: Variables;
    };
    const [, kind, operation = ""] =
      /(query|mutation)\s+(\w+)/.exec(query) ?? [];
    operations.push(operation);

    if (failure && failure !== "unreachable") {
      return Response.json(
        { errors: [RATELIMITED] },
        {
          status: 429,
          headers: { "retry-after": String(failure.retryAfterSeconds) },
        },
      );
    }

    // The key alone: behind "Bearer", Linear refuses it like a made-up one.
    const key = authorization ? keys.get(authorization) : undefined;
    if (!key) {
      return Response.json({ errors: [NOT_AUTHENTICATED] }, { status: 401 });
    }

    try {
      const needed = kind === "mutation" ? "createIssues" : "read";
      if (!key.permissions.includes(needed)) throw new Refusal(FORBIDDEN, 403);

      const respond = answers[operation];
      if (!respond) throw new Error(`No answer for ${operation}.`);
      return Response.json({ data: respond(key, variables ?? {}) });
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      return Response.json(
        { errors: [error.graphqlError] },
        { status: error.status },
      );
    }
  }

  return {
    issues,
    keys,
    operations,
    answer,
    /** Stands in for the global `fetch`, for `api.linear.app` only. */
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      if (request.url !== "https://api.linear.app/graphql") {
        throw new Error(`Unexpected request to ${request.url}.`);
      }
      if (failure === "unreachable") throw new TypeError("fetch failed");
      return answer(request.headers.get("authorization"), await request.text());
    },
    /** Lets every request fail from now on; null ends it. */
    failWith: (next: typeof failure) => {
      failure = next;
    },
    /** What a person does in Linear: drags the issue to another column. */
    moveIssue: (id: string, stateName: string) => {
      const issue = findIssue(id);
      const state = required(
        teams
          .find((team) => team.id === issue.teamId)
          ?.states.find(({ name }) => name === stateName),
        `state ${stateName}`,
      );
      update(issue, { stateId: state.id });
    },
    /** What a person does in Linear: deletes the issue, which trashes it. */
    trashIssue: (id: string) => update(findIssue(id), { trashed: true }),
  };
}

function canSee(teamId: string, key: ApiKey) {
  return !key.teamIds || key.teamIds.includes(teamId);
}

/** A workspace with one team, and a key that may do everything. */
export function createAcmeLinearDouble(
  options: Partial<LinearApiDoubleOptions> = {},
) {
  return createLinearApiDouble({
    workspace: { id: "linear_org_acme", name: "Acme", urlKey: "acme" },
    teams: [
      {
        id: "team_web",
        key: "WEB",
        name: "Website",
        states: [
          { id: "backlog", name: "Backlog", type: "backlog", color: "#bec2c8" },
          { id: "todo", name: "Todo", type: "unstarted", color: "#e2e2e2" },
          {
            id: "progress",
            name: "In Progress",
            type: "started",
            color: "#f2c94c",
          },
          {
            id: "review",
            name: "In Review",
            type: "started",
            color: "#0f783c",
          },
          { id: "done", name: "Done", type: "completed", color: "#5e6ad2" },
          {
            id: "canceled",
            name: "Canceled",
            type: "canceled",
            color: "#95a2b3",
          },
        ],
        labels: [{ id: "label_bug", name: "Bug", color: "#eb5757" }],
      },
    ],
    apiKeys: {
      [ACME_API_KEY]: {
        ownerName: "Priya Raman",
        permissions: ["read", "createIssues"],
      },
    },
    ...options,
  });
}

export const ACME_API_KEY = "lin_api_test_priya";

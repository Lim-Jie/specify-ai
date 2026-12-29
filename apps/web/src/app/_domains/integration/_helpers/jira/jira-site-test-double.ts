// A Jira Cloud site in memory, for tests: it checks the authorization and the
// scopes as Atlassian's gateway does, keeps its issues, and answers in the
// shapes and with the errors of the Jira REST API.

const GATEWAY = "https://api.atlassian.com/ex/jira";

const STATUSES = {
  "To Do": "new",
  "In Progress": "indeterminate",
  Done: "done",
} as const;

type FakeJiraStatus = keyof typeof STATUSES;

type FakeAccess = {
  /** Null for a token made without scopes, which only the site accepts. */
  scopes: string[] | null;
  canOpenJira?: boolean;
  canCreateIssues?: boolean;
};

type FakeIssue = {
  id: string;
  key: string;
  projectId: string;
  summary: string;
  labels: string[];
  status: FakeJiraStatus;
  updatedAt: Date;
  attachments: string[];
};

type JiraSiteTestDoubleOptions = {
  host?: string;
  cloudId?: string;
  projects?: { id: string; key: string; name: string }[];
};

export const ALL_JIRA_SCOPES = [
  "read:jira-user",
  "read:jira-work",
  "write:jira-work",
];

/** The Authorization header an API token of this account is sent with. */
export const fakeJiraBasicAuthorization = (email: string, apiToken: string) =>
  `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;

export function jiraSiteTestDouble({
  host = "acme.atlassian.net",
  cloudId = "11111111-aaaa-4bbb-8ccc-222222222222",
  projects = [{ id: "10001", key: "PAY", name: "Payments" }],
}: JiraSiteTestDoubleOptions = {}) {
  const access = new Map<string, FakeAccess>();
  const issues = new Map<string, FakeIssue>();
  const hiddenProjectIds = new Set<string>();
  const requests: { method: string; path: string; authorization: string }[] =
    [];
  let nextIssueNumber = 1;
  let outage: { status: number; retryAfter?: string } | null = null;

  const visibleProjects = () =>
    projects.filter(({ id }) => !hiddenProjectIds.has(id));
  const findProject = (idOrKey: string) =>
    visibleProjects().find(({ id, key }) => id === idOrKey || key === idOrKey);
  const findIssue = (idOrKey: string) =>
    [...issues.values()].find(
      ({ id, key, projectId }) =>
        (id === idOrKey || key === idOrKey) && !hiddenProjectIds.has(projectId),
    );

  function showIssue({ id, key, summary, status, updatedAt }: FakeIssue) {
    return {
      id,
      key,
      self: `${GATEWAY}/${cloudId}/rest/api/3/issue/${id}`,
      fields: {
        summary,
        status: { name: status, statusCategory: { key: STATUSES[status] } },
        updated: updatedAt.toISOString().replace("Z", "+0000"),
      },
    };
  }

  function createIssue(fields: Record<string, unknown>): Response {
    const { project, issuetype, summary, labels } = fields as {
      project?: { id: string };
      issuetype?: { id: string };
      summary?: string;
      labels?: string[];
    };
    const target = project && findProject(project.id);
    if (!target) return refuse(400, { project: "valid project is required" });
    if (issuetype?.id !== "10010") {
      return refuse(400, { issuetype: "Specify a valid issue type" });
    }
    if (!summary) {
      return refuse(400, {
        summary: "You must specify a summary of the issue.",
      });
    }
    const number = nextIssueNumber++;
    const issue: FakeIssue = {
      id: String(20_000 + number),
      key: `${target.key}-${number}`,
      projectId: target.id,
      summary,
      labels: labels ?? [],
      status: "To Do",
      updatedAt: new Date(),
      attachments: [],
    };
    issues.set(issue.id, issue);
    const { id, key, self } = showIssue(issue);
    return json({ id, key, self }, 201);
  }

  async function answerIssue(
    issue: FakeIssue,
    resource: string | undefined,
    request: Request,
  ): Promise<Response> {
    if (!resource) return json(showIssue(issue));
    if (resource === "attachments") {
      if (request.headers.get("x-atlassian-token") !== "no-check") {
        return new Response("XSRF check failed", { status: 403 });
      }
      const file = (await request.formData()).get("file");
      if (!(file instanceof File)) return refuse(400, {});
      issue.attachments.push(file.name);
      return json([{ id: "1", filename: file.name }]);
    }
    if (resource !== "transitions") return new Response(null, { status: 404 });

    const names = Object.keys(STATUSES) as FakeJiraStatus[];
    if (request.method === "GET") {
      return json({
        transitions: names.map((name, index) => ({
          id: String(index + 1),
          name,
          to: { name, statusCategory: { key: STATUSES[name] } },
          fields:
            name === "Done"
              ? { resolution: { allowedValues: [{ name: "Done" }] } }
              : {},
        })),
      });
    }
    const { transition } = (await request.json()) as {
      transition: { id: string };
    };
    const status = names[Number(transition.id) - 1];
    if (!status) return refuse(400, {});
    Object.assign(issue, { status, updatedAt: new Date() });
    return new Response(null, { status: 204 });
  }

  /** The scope the gateway asks of a request, before Jira reads it. */
  function scopeOf(method: string, path: string) {
    if (path === "/myself") return "read:jira-user";
    if (path.startsWith("/webhook")) return "manage:jira-webhook";
    return method === "GET" || path === "/issue/bulkfetch"
      ? "read:jira-work"
      : "write:jira-work";
  }

  async function answerJira(
    path: string,
    request: Request,
    { canCreateIssues = true }: FakeAccess,
  ) {
    const [, resource, id, detail, nested] = path.split("/");
    const { method } = request;

    if (path === "/myself") {
      return json({ accountId: "712020:fake", displayName: "Specify" });
    }
    if (path === "/mypermissions") {
      return json({
        permissions: { CREATE_ISSUES: { havePermission: canCreateIssues } },
      });
    }
    if (path === "/project/search") {
      return json({ values: visibleProjects(), isLast: true });
    }
    if (resource === "project" && id) {
      return findProject(id)
        ? json(findProject(id))
        : refuse(404, {}, `No project could be found with key '${id}'.`);
    }
    if (path === "/issue" && method === "POST") {
      const { fields } = (await request.json()) as {
        fields: Record<string, unknown>;
      };
      return createIssue(fields);
    }
    if (path === "/issue/bulkfetch") {
      const { issueIdsOrKeys } = (await request.json()) as {
        issueIdsOrKeys: string[];
      };
      return json({
        issues: issueIdsOrKeys
          .map(findIssue)
          .filter((issue) => issue !== undefined)
          .map(showIssue),
        issueErrors: [],
      });
    }
    if (resource === "issue" && id === "createmeta" && detail) {
      return json(
        path.split("/").length > 5
          ? {
              fields: [{ fieldId: "summary", name: "Summary", required: true }],
            }
          : { issueTypes: [{ id: "10010", name: "Task", subtask: false }] },
      );
    }
    if (resource === "issue" && id && !nested) {
      const issue = findIssue(id);
      return issue
        ? answerIssue(issue, detail, request)
        : refuse(
            404,
            {},
            "Issue does not exist or you do not have permission to see it.",
          );
    }
    if (path === "/webhook" && method === "POST") {
      return json({ webhookRegistrationResult: [{ createdWebhookId: 1000 }] });
    }
    if (path === "/webhook/refresh" && method === "PUT") {
      return json({ expirationDate: "2026-07-01T00:00:00.000+0000" });
    }
    return new Response(null, { status: 404 });
  }

  async function respond(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const authorization = authorizationOf(request);
    requests.push({
      method: request.method,
      path: `${url.host}${url.pathname}`,
      authorization,
    });
    if (outage) {
      return new Response("{}", {
        status: outage.status,
        headers: outage.retryAfter ? { "retry-after": outage.retryAfter } : {},
      });
    }

    const known = access.get(authorization);
    if (url.host === host) {
      if (url.pathname === "/_edge/tenant_info") return json({ cloudId });
      const isAccepted =
        url.pathname === "/rest/api/3/myself" && known?.scopes === null;
      return isAccepted
        ? json({ accountId: "712020:fake" })
        : new Response("Client must be authenticated.", { status: 401 });
    }

    const base = `/ex/jira/${cloudId}/rest/api/3`;
    if (url.host !== "api.atlassian.com" || !url.pathname.startsWith(base)) {
      return new Response("<html>Not found</html>", { status: 404 });
    }
    if (!known?.scopes) {
      return json({ code: 401, message: "Unauthorized" }, 401);
    }
    const path = url.pathname.slice(base.length);
    if (path.startsWith("/webhook") && authorization.startsWith("Basic ")) {
      return refuse(
        403,
        {},
        "The app is not permitted to access this resource.",
      );
    }
    if (!known.scopes.includes(scopeOf(request.method, path))) {
      const message = "Unauthorized; scope does not match";
      return json({ code: 401, message }, 401);
    }
    if (known.canOpenJira === false) {
      return refuse(403, {}, "User does not have access to this product.");
    }
    return answerJira(path, request, known);
  }

  return {
    host,
    cloudId,
    requests,
    /** Stands in for `fetch`, so nothing leaves the machine. */
    fetch: (input: string | URL | Request, init?: RequestInit) =>
      respond(new Request(input, init)),
    accept: (authorization: string, given: Partial<FakeAccess> = {}) => {
      access.set(authorization, { scopes: ALL_JIRA_SCOPES, ...given });
    },
    refuse: (authorization: string) => access.delete(authorization),
    breakDown: (status: number, retryAfter?: string) => {
      outage = { status, retryAfter };
    },
    recover: () => {
      outage = null;
    },
    listIssues: () => [...issues.values()],
    addIssue: (issue: Partial<FakeIssue> & { id: string }) => {
      issues.set(issue.id, {
        key: `PAY-${issue.id}`,
        projectId: projects[0]?.id ?? "",
        summary: "",
        labels: [],
        status: "To Do",
        updatedAt: new Date(),
        attachments: [],
        ...issue,
      });
    },
    moveIssue: (id: string, status: FakeJiraStatus, updatedAt = new Date()) => {
      const issue = issues.get(id);
      if (issue) issues.set(id, { ...issue, status, updatedAt });
    },
    deleteIssue: (id: string) => issues.delete(id),
    hideProject: (id: string) => hiddenProjectIds.add(id),
    showProject: (id: string) => hiddenProjectIds.delete(id),
  };
}

const authorizationOf = (request: Request) =>
  request.headers.get("authorization") ?? "";

const json = (body: unknown, status = 200) => Response.json(body, { status });

const refuse = (
  status: number,
  errors: Record<string, string>,
  message?: string,
) => json({ errorMessages: message ? [message] : [], errors }, status);

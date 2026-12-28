/**
 * Contract tests for the agent's view of its Project: they assert on the
 * responses an Agent-token caller observes.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  agentApiPrisma,
  agentRequest,
  agentTokenRow,
  blockRateLimit,
  PROJECT_ID,
  PROJECT_PUBLIC_ID,
  resetAgentApiDoubles,
  revokeAgentToken,
} from "../_helpers/agent-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { agentApiPrisma } = await import("../_helpers/agent-api-test-doubles");
  return { prisma: agentApiPrisma };
});

const { GET } = await import("./route");

const PROJECT_URL = `https://app.test/api/v1/agent/project?project=${PROJECT_PUBLIC_ID}`;

const plainProject = {
  id: PROJECT_ID,
  publicId: PROJECT_PUBLIC_ID,
  name: "Acme",
  gitHubLink: null,
  jiraLink: null,
  linearLink: null,
  trelloLink: null,
  slackLink: null,
};

// The rows whole, secrets included, whatever the query selects.
const connectedProject = {
  ...plainProject,
  apiKeyHash: "secret-hash",
  gitHubLink: {
    repoId: 1,
    repoFullName: "acme/web",
    autoCreateIssues: true,
    gitHubInstallation: { installationId: 4242, accountLogin: "acme" },
  },
  jiraLink: {
    jiraProjectKey: "PAY",
    jiraProjectName: "Payments",
    autoCreateIssues: false,
    jiraInstallation: {
      siteUrl: "https://acme.atlassian.net",
      cloudId: "secret-cloud",
      accessToken: "secret-token",
      refreshToken: "secret-refresh",
      webhookToken: "secret-webhook",
    },
  },
  linearLink: {
    teamKey: "ENG",
    teamName: "Engineering",
    autoCreateIssues: true,
    linearInstallation: { accessToken: "secret-token" },
  },
  trelloLink: {
    boardName: "Website",
    boardUrl: "https://trello.com/b/abc123/website",
    autoCreateIssues: false,
    trelloInstallation: { memberDisplayName: "secret-member" },
  },
  slackLink: {
    channelId: "C042",
    channelName: "feedback",
    enabled: true,
    installation: { botToken: "secret-bot" },
  },
};

beforeEach(() => {
  resetAgentApiDoubles();
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
  agentApiPrisma.project.findUnique.mockResolvedValue(connectedProject);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/v1/agent/project", () => {
  it("names what the Project is linked to, and nothing else of the Installations", async () => {
    const response = await GET(agentRequest(PROJECT_URL));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      id: PROJECT_PUBLIC_ID,
      name: "Acme",
      integrations: {
        github: {
          repository: "acme/web",
          url: "https://github.com/acme/web",
          createsIssues: true,
        },
        jira: {
          projectKey: "PAY",
          projectName: "Payments",
          siteUrl: "https://acme.atlassian.net",
          createsIssues: false,
        },
        linear: {
          teamKey: "ENG",
          teamName: "Engineering",
          createsIssues: true,
        },
        trello: {
          boardName: "Website",
          url: "https://trello.com/b/abc123/website",
          createsIssues: false,
        },
        slack: { channelName: "feedback" },
      },
    });
  });

  it("never selects a secret, an account or an installation ID", async () => {
    await GET(agentRequest(PROJECT_URL));

    const query = JSON.stringify(
      agentApiPrisma.project.findUnique.mock.calls[0],
    );
    expect(query).not.toMatch(
      /token|cipher|secret|cloudId|installationId|member|email|account|hash/i,
    );
  });

  it("answers null for a tool that is not linked, or a Slack channel turned off", async () => {
    agentApiPrisma.project.findUnique.mockResolvedValue({
      ...plainProject,
      slackLink: { channelName: "feedback", enabled: false },
    });

    const response = await GET(agentRequest(PROJECT_URL));

    await expect(response.json()).resolves.toMatchObject({
      integrations: {
        github: null,
        jira: null,
        linear: null,
        trello: null,
        slack: null,
      },
    });
  });

  it("refuses a request without a token, and a revoked token", async () => {
    const anonymous = await GET(agentRequest(PROJECT_URL, { token: null }));
    expect(anonymous.status).toBe(401);

    revokeAgentToken();
    const revoked = await GET(agentRequest(PROJECT_URL));
    expect(revoked.status).toBe(401);
    expect(agentApiPrisma.project.findUnique).not.toHaveBeenCalled();
  });

  it("refuses a token that may not read", async () => {
    agentApiPrisma.agentToken.findFirst.mockResolvedValue(
      agentTokenRow(["feedbacks:link", "feedbacks:update_status"]),
    );

    const response = await GET(agentRequest(PROJECT_URL));

    expect(response.status).toBe(403);
    expect(agentApiPrisma.project.findUnique).not.toHaveBeenCalled();
  });

  it("reports another organization's Project as not found", async () => {
    const response = await GET(
      agentRequest(
        "https://app.test/api/v1/agent/project?project=proj_someone_else",
      ),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Project not found",
      code: "NOT_FOUND",
    });
    expect(agentApiPrisma.project.findUnique).not.toHaveBeenCalled();
  });

  it("asks for a Project", async () => {
    const response = await GET(
      agentRequest("https://app.test/api/v1/agent/project"),
    );

    expect(response.status).toBe(422);
  });

  it("holds the caller to the read rate limit", async () => {
    blockRateLimit();

    const response = await GET(agentRequest(PROJECT_URL));

    expect(response.status).toBe(429);
  });
});

import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  agentApiPrisma,
  agentRequest,
  agentTokenRow,
  blockRateLimit,
  PROJECT_ID,
  resetAgentApiDoubles,
  revokeAgentToken,
} from "../../../_helpers/agent-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { agentApiPrisma } =
    await import("../../../_helpers/agent-api-test-doubles");
  return { prisma: agentApiPrisma };
});

const { POST } = await import("./route");

const FEEDBACK_ID = "11111111-1111-4111-8111-111111111111";
const LINKS_URL = `https://app.test/api/v1/agent/feedbacks/${FEEDBACK_ID}/links`;
const PULL_URL = "https://github.com/acme/web/pull/12";
const TICKET_URL = "https://acme.atlassian.net/browse/PAY-12";
const URL_NOTICE =
  "Enter the address of a GitHub issue or pull request, such as https://github.com/acme/web/pull/12, or of a Jira issue, such as https://acme.atlassian.net/browse/PAY-12.";

/** Next hands the handler its dynamic segments as a promise. */
function routeContext(id: string = FEEDBACK_ID) {
  return { params: Promise.resolve({ id }) };
}

function linkRequest(body: unknown) {
  return agentRequest(LINKS_URL, { method: "POST", body });
}

/**
 * The feedback as the lookup sees it: visible only when its project is one of
 * the token organization's.
 */
function seedFeedback(projectId = PROJECT_ID) {
  agentApiPrisma.feedback.findMany.mockImplementation(
    async ({ where }: { where: { projectId: { in: string[] } } }) =>
      where.projectId.in.includes(projectId) ? [{ id: FEEDBACK_ID }] : [],
  );
}

beforeEach(() => {
  resetAgentApiDoubles();
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
  seedFeedback();
  agentApiPrisma.jiraInstallation.findFirst.mockResolvedValue(null);
  agentApiPrisma.feedbackLink.count.mockResolvedValue(0);
  agentApiPrisma.feedbackLink.upsert.mockImplementation(
    async ({ create }: { create: { provider: string; url: string } }) => ({
      provider: create.provider,
      url: create.url,
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/v1/agent/feedbacks/[id]/links", () => {
  it("refuses a request without an agent token", async () => {
    const response = await POST(
      agentRequest(LINKS_URL, {
        method: "POST",
        token: null,
        body: { url: PULL_URL },
      }),
      routeContext(),
    );

    expect(response.status).toBe(401);
    expect(agentApiPrisma.feedbackLink.upsert).not.toHaveBeenCalled();
  });

  it.each([PULL_URL, TICKET_URL])(
    "refuses a revoked token for %s",
    async (url) => {
      revokeAgentToken();

      const response = await POST(linkRequest({ url }), routeContext());

      expect(response.status).toBe(401);
      expect(agentApiPrisma.feedback.findMany).not.toHaveBeenCalled();
      expect(agentApiPrisma.feedbackLink.upsert).not.toHaveBeenCalled();
    },
  );

  it.each([PULL_URL, TICKET_URL])(
    "refuses a token created before the link scope for %s, whatever else it may do",
    async (url) => {
      agentApiPrisma.agentToken.findFirst.mockResolvedValue(
        agentTokenRow([
          "feedbacks:read",
          "feedbacks:create",
          "feedbacks:update_status",
        ]),
      );

      const response = await POST(linkRequest({ url }), routeContext());

      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toEqual({
        error: "Insufficient permissions",
        code: "FORBIDDEN",
      });
      expect(agentApiPrisma.feedbackLink.upsert).not.toHaveBeenCalled();
    },
  );

  it("holds the caller to the write rate limit", async () => {
    blockRateLimit();

    const response = await POST(linkRequest({ url: PULL_URL }), routeContext());

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toMatchObject({
      code: "RATE_LIMITED",
      limit: 120,
    });
  });

  it("rejects an id that is not a feedback id", async () => {
    const response = await POST(
      linkRequest({ url: PULL_URL }),
      routeContext("not-an-id"),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid feedback ID",
      code: "VALIDATION_ERROR",
    });
  });

  it("rejects a body that is not JSON", async () => {
    const response = await POST(
      agentRequest(LINKS_URL, { method: "POST", rawBody: "{" }),
      routeContext(),
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid JSON body",
      code: "VALIDATION_ERROR",
    });
  });

  it.each([
    {},
    { url: "https://example.com/acme/web/pull/12" },
    { url: "javascript:alert(1)" },
    { url: "https://github.com/acme/web" },
    { url: "http://acme.atlassian.net/browse/PAY-12" },
    { url: "https://user:secret@acme.atlassian.net/browse/PAY-12" },
    { url: "https://acme.atlassian.net.evil.test/browse/PAY-12" },
    { url: "https://acme.atlassian.net/browse/not-a-key" },
    { url: "https://jira.acme.com/browse/PAY-12" },
  ])("rejects %j and says what a link is", async (body) => {
    const response = await POST(linkRequest(body), routeContext());

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: URL_NOTICE,
      code: "VALIDATION_ERROR",
    });
    expect(agentApiPrisma.feedbackLink.upsert).not.toHaveBeenCalled();
  });

  it.each([PULL_URL, TICKET_URL])(
    "reports a feedback outside the token's organization as not found for %s",
    async (url) => {
      seedFeedback("someone-elses-project");

      const response = await POST(linkRequest({ url }), routeContext());

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        error: "Feedback not found",
        code: "NOT_FOUND",
      });
      expect(agentApiPrisma.feedbackLink.upsert).not.toHaveBeenCalled();
    },
  );

  it("refuses a ticket ID that two projects share rather than guess", async () => {
    agentApiPrisma.feedback.findMany.mockResolvedValue([
      { id: FEEDBACK_ID },
      { id: "22222222-2222-4222-8222-222222222222" },
    ]);

    const response = await POST(
      linkRequest({ url: PULL_URL }),
      routeContext("ACM-12"),
    );

    expect(response.status).toBe(404);
    expect(agentApiPrisma.feedbackLink.upsert).not.toHaveBeenCalled();
  });

  it("links the feedback its ticket ID names, under the rebuilt address", async () => {
    const response = await POST(
      linkRequest({ url: `${PULL_URL}?tab=1#discussion_r1` }),
      routeContext("acm-12"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      feedbackId: FEEDBACK_ID,
      provider: "github",
      url: PULL_URL,
    });
    expect(agentApiPrisma.feedback.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ticketNumber: 12,
          project: { ticketPrefix: "ACM" },
          projectId: { in: [PROJECT_ID] },
        },
      }),
    );
  });
});

describe("a Jira issue at POST /api/v1/agent/feedbacks/[id]/links", () => {
  it("is linked under its rebuilt address, on any site Atlassian hosts", async () => {
    const response = await POST(
      linkRequest({ url: "https://acme.atlassian.net/browse/pay-12?a=1#b" }),
      routeContext("ACM-12"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      feedbackId: FEEDBACK_ID,
      provider: "jira",
      url: TICKET_URL,
    });
  });

  it("is linked on the site the organization connected, under its own domain", async () => {
    agentApiPrisma.jiraInstallation.findFirst.mockResolvedValue({
      siteUrl: "https://jira.acme.com",
    });
    const url = "https://jira.acme.com/browse/PAY-12";

    const response = await POST(linkRequest({ url }), routeContext());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ url });
  });
});

describe("the size of POST /api/v1/agent/feedbacks/[id]/links", () => {
  it.each(oversizedBodies(64 * 1024))(
    "refuses a body above 64 KiB that %s",
    async (_case, oversized) => {
      const { body, headers } = oversized();

      const response = await POST(
        agentRequest(LINKS_URL, { method: "POST", rawBody: body, headers }),
        routeContext(),
      );

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
        code: "PAYLOAD_TOO_LARGE",
      });
    },
  );
});

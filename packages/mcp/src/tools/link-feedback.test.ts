import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BASE_URL, connectTools, fetchStub } from "../testing/connect-tools";
import { registerLinkFeedback } from "./link-feedback";

const FEEDBACK_ID = "11111111-1111-4111-8111-111111111111";
const NOTICE =
  "Enter the address of a GitHub issue or pull request, or of a Jira issue.";
const JIRA_URL = "https://acme.atlassian.net/browse/PAY-12";

const GITHUB = "https://github.com/";

let sentBodies: unknown[] = [];

beforeEach(() => {
  sentBodies = [];
  vi.stubGlobal(
    "fetch",
    fetchStub({
      [`${BASE_URL}/api/v1/agent/feedbacks/ACM-12/links`]: (_url, init) => {
        const body = JSON.parse(init?.body as string) as { url: string };
        sentBodies.push(body);
        if (body.url !== JIRA_URL && !body.url.startsWith(GITHUB)) {
          return Response.json(
            { error: NOTICE, code: "VALIDATION_ERROR" },
            { status: 422 },
          );
        }
        return Response.json({
          feedbackId: FEEDBACK_ID,
          provider: body.url === JIRA_URL ? "jira" : "github",
          url: body.url,
        });
      },
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("link_feedback", () => {
  it("links a Feedback named by its ticket ID and reports the link", async () => {
    const client = await connectTools(registerLinkFeedback);
    const url = "https://github.com/acme/web/pull/12";

    const result = await client.callTool({
      name: "link_feedback",
      arguments: { feedback_id: "ACM-12", url },
    });

    expect(result.isError).toBeFalsy();
    expect(sentBodies).toEqual([{ url }]);
    expect(result.content).toEqual([
      { type: "text", text: `Feedback ${FEEDBACK_ID} linked to ${url}.` },
    ]);
  });

  it("links a Jira ticket by its address", async () => {
    const client = await connectTools(registerLinkFeedback);

    const result = await client.callTool({
      name: "link_feedback",
      arguments: { feedback_id: "ACM-12", url: JIRA_URL },
    });

    expect(sentBodies).toEqual([{ url: JIRA_URL }]);
    expect(result.content).toEqual([
      { type: "text", text: `Feedback ${FEEDBACK_ID} linked to ${JIRA_URL}.` },
    ]);
  });

  it("says that a server from before Jira links has to be updated", async () => {
    const olderNotice =
      "Enter the address of a GitHub issue or pull request, such as https://github.com/acme/web/pull/12.";
    vi.stubGlobal(
      "fetch",
      fetchStub({
        [`${BASE_URL}/api/v1/agent/feedbacks/ACM-12/links`]: () =>
          Response.json(
            { error: olderNotice, code: "VALIDATION_ERROR" },
            { status: 422 },
          ),
      }),
    );
    const client = await connectTools(registerLinkFeedback);

    const result = await client.callTool({
      name: "link_feedback",
      arguments: { feedback_id: "ACM-12", url: JIRA_URL },
    });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      {
        type: "text",
        text: `Error: ${olderNotice} This Specify server links GitHub only: update it to link Jira tickets.`,
      },
    ]);
  });

  it("passes on why the API refuses an address", async () => {
    const client = await connectTools(registerLinkFeedback);

    const result = await client.callTool({
      name: "link_feedback",
      arguments: { feedback_id: "ACM-12", url: "https://example.com/12" },
    });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      { type: "text", text: `Error: ${NOTICE}` },
    ]);
  });
});

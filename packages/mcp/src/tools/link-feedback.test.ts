import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BASE_URL, connectTools, fetchStub } from "../testing/connect-tools";
import { registerLinkFeedback } from "./link-feedback";

const FEEDBACK_ID = "11111111-1111-4111-8111-111111111111";
const NOTICE = "Enter the address of a GitHub issue or pull request.";

let sentBodies: unknown[] = [];

beforeEach(() => {
  sentBodies = [];
  vi.stubGlobal(
    "fetch",
    fetchStub({
      [`${BASE_URL}/api/v1/agent/feedbacks/ACM-12/links`]: (_url, init) => {
        const body = JSON.parse(init?.body as string) as { url: string };
        sentBodies.push(body);
        if (!body.url.startsWith("https://github.com/")) {
          return Response.json(
            { error: NOTICE, code: "VALIDATION_ERROR" },
            { status: 422 },
          );
        }
        return Response.json({
          feedbackId: FEEDBACK_ID,
          provider: "github",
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

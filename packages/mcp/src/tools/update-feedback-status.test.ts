import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedbackStatusEnum } from "../schemas";
import { BASE_URL, connectTools, fetchStub } from "../testing/connect-tools";
import { registerUpdateFeedbackStatus } from "./update-feedback-status";

const FEEDBACK_ID = "11111111-1111-4111-8111-111111111111";

let sentBodies: unknown[] = [];

beforeEach(() => {
  sentBodies = [];
  vi.stubGlobal(
    "fetch",
    fetchStub({
      [`${BASE_URL}/api/v1/agent/feedbacks/${FEEDBACK_ID}/status`]: (
        _url,
        init,
      ) => {
        const body = JSON.parse(init?.body as string) as { status: string };
        sentBodies.push(body);
        return Response.json({
          id: FEEDBACK_ID,
          status: body.status,
          updatedAt: "2026-01-02T03:04:05.000Z",
        });
      },
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("update_feedback_status", () => {
  it.each(FeedbackStatusEnum.options)(
    "sets a Feedback to %s",
    async (status) => {
      const client = await connectTools(registerUpdateFeedbackStatus);

      const result = await client.callTool({
        name: "update_feedback_status",
        arguments: { feedback_id: FEEDBACK_ID, status },
      });

      expect(result.isError).toBeFalsy();
      expect(sentBodies).toEqual([{ status }]);
      expect(result.content).toEqual([
        {
          type: "text",
          text: `Feedback ${FEEDBACK_ID} status updated to "${status}".`,
        },
      ]);
    },
  );

  // Some clients drop the server's instructions: the tool has to say it alone.
  it("says which status goes with each step, and which are the team's", async () => {
    const client = await connectTools(registerUpdateFeedbackStatus);

    const { tools } = await client.listTools();
    const description = tools[0]?.description;

    expect(description).toContain(
      "asks for work on a 'new' item: set 'approved'",
    );
    expect(description).toContain("You start: 'in_progress'");
    expect(description).toContain("the problem is fixed: 'resolved'");
    expect(description).toContain(
      "'partially_approved', 'rejected' and 'closed' (archived) are the team's decision",
    );
    expect(description).toContain(
      "Never change an item you were not asked about",
    );
  });

  it("refuses a status outside the vocabulary", async () => {
    const client = await connectTools(registerUpdateFeedbackStatus);

    const result = await client.callTool({
      name: "update_feedback_status",
      arguments: { feedback_id: FEEDBACK_ID, status: "on_hold" },
    });

    expect(result.isError).toBe(true);
    expect(sentBodies).toEqual([]);
  });
});

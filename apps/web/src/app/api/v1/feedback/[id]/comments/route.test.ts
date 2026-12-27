/**
 * Contract tests for the widget API's comments on one Feedback: a Reviewer of
 * the Project reads and writes them, and deletes only their own.
 */

import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockRateLimit,
  FEEDBACK_ID,
  feedbackRow,
  REVIEWER_ID,
  resetWidgetApiDoubles,
  widgetApiPrisma,
  widgetRequest,
} from "../../_helpers/widget-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { widgetApiPrisma } =
    await import("../../_helpers/widget-api-test-doubles");
  return { prisma: widgetApiPrisma };
});

const listFeedbackTimeline = vi.fn();
vi.mock("@/app/_domains/feedback/_services/list-feedback-timeline", () => ({
  listFeedbackTimeline,
}));

const { GET, POST } = await import("./route");
const { DELETE } = await import("./[commentId]/route");

const ROUTE_URL = `https://app.test/api/v1/feedback/${FEEDBACK_ID}/comments`;
const routeParams = { params: Promise.resolve({ id: FEEDBACK_ID }) };
const at = new Date("2026-12-01T09:00:00.000Z");

beforeEach(() => {
  resetWidgetApiDoubles();
  widgetApiPrisma.feedbackComment.create.mockResolvedValue({ id: "comment_1" });
  widgetApiPrisma.feedbackComment.updateMany.mockResolvedValue({ count: 1 });
  listFeedbackTimeline.mockResolvedValue({
    entries: [
      {
        kind: "created",
        id: "created",
        createdAt: at,
        actor: { kind: "reviewer", name: "Ann" },
      },
      {
        kind: "comment",
        id: "comment_team",
        createdAt: at,
        actor: { kind: "member", name: "Dana" },
        body: "On it.",
        isDeleted: false,
        canDelete: false,
      },
      {
        kind: "edited",
        id: "edit_team",
        createdAt: at,
        actor: { kind: "member", name: "Dana" },
      },
      {
        kind: "comment",
        id: "comment_mine",
        createdAt: at,
        actor: { kind: "reviewer", name: "Ann" },
        body: null,
        isDeleted: true,
        canDelete: false,
      },
    ],
  });
});

describe("GET /api/v1/feedback/:id/comments", () => {
  it("answers the comments and edits alone, named, the team's marked", async () => {
    const response = await GET(widgetRequest(ROUTE_URL), routeParams);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      comments: [
        {
          id: "comment_team",
          author: "Dana · Team",
          side: "team",
          body: "On it.",
          mine: false,
          createdAt: at.toISOString(),
        },
        {
          id: "edit_team",
          author: "Dana · Team",
          side: "team",
          body: "Edited this item.",
          mine: false,
          createdAt: at.toISOString(),
        },
        {
          id: "comment_mine",
          author: "Ann",
          side: "client",
          body: null,
          mine: false,
          createdAt: at.toISOString(),
        },
      ],
    });
    expect(listFeedbackTimeline).toHaveBeenCalledWith({
      feedbackId: FEEDBACK_ID,
      viewer: { kind: "reviewer", reviewerId: REVIEWER_ID },
    });
  });

  it("answers 404 for a Feedback of another Project", async () => {
    widgetApiPrisma.feedback.findFirst.mockResolvedValue(null);

    const response = await GET(widgetRequest(ROUTE_URL), routeParams);

    expect(response.status).toBe(404);
    expect(listFeedbackTimeline).not.toHaveBeenCalled();
  });

  it("refuses a request without a working Reviewer token", async () => {
    widgetApiPrisma.reviewer.findFirst.mockResolvedValue(null);

    const response = await GET(widgetRequest(ROUTE_URL), routeParams);

    expect(response.status).toBe(403);
  });
});

describe("POST /api/v1/feedback/:id/comments", () => {
  function post(body: unknown) {
    return POST(
      widgetRequest(ROUTE_URL, {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "content-type": "application/json" },
      }),
      routeParams,
    );
  }

  it("stores the comment as the Reviewer's", async () => {
    const response = await post({ body: " Thanks. " });

    expect(response.status).toBe(201);
    expect(widgetApiPrisma.feedbackComment.create).toHaveBeenCalledWith({
      data: {
        feedbackId: FEEDBACK_ID,
        body: "Thanks.",
        authorKind: "reviewer",
        authorUserId: null,
        authorReviewerId: REVIEWER_ID,
      },
      select: { id: true },
    });
  });

  it("hides the secret of the Feedback's page in the comment", async () => {
    widgetApiPrisma.feedback.findUnique.mockResolvedValue({
      pageUrl: "https://client.test/invite?token=%5Bredacted%5D",
    });

    await post({ body: "Still at https://client.test/invite?token=abc." });

    expect(widgetApiPrisma.feedbackComment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          body: "Still at https://client.test/invite?token=%5Bredacted%5D.",
        }),
      }),
    );
  });

  it("takes a comment once the team has decided, unlike an edit", async () => {
    widgetApiPrisma.feedback.findFirst.mockResolvedValue(
      feedbackRow({ status: "rejected" }),
    );

    expect((await post({ body: "Why not?" })).status).toBe(201);
  });

  it("refuses an empty or overlong comment", async () => {
    expect((await post({ body: "" })).status).toBe(422);
    expect((await post({ body: "a".repeat(2001) })).status).toBe(422);
    expect(widgetApiPrisma.feedbackComment.create).not.toHaveBeenCalled();
  });

  it("answers 429 past the comment rate limit", async () => {
    blockRateLimit();

    expect((await post({ body: "Hi" })).status).toBe(429);
    expect(widgetApiPrisma.feedbackComment.create).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/v1/feedback/:id/comments/:commentId", () => {
  function remove() {
    return DELETE(
      widgetRequest(`${ROUTE_URL}/comment_1`, { method: "DELETE" }),
      {
        params: Promise.resolve({ id: FEEDBACK_ID, commentId: "comment_1" }),
      },
    );
  }

  it("deletes only a comment the Reviewer wrote", async () => {
    const response = await remove();

    expect(response.status).toBe(204);
    expect(widgetApiPrisma.feedbackComment.updateMany).toHaveBeenCalledWith({
      where: {
        id: "comment_1",
        feedbackId: FEEDBACK_ID,
        deletedAt: null,
        authorKind: "reviewer",
        authorReviewerId: REVIEWER_ID,
      },
      data: { body: "", deletedAt: expect.any(Date) as Date },
    });
  });

  it("answers 404 for someone else's comment", async () => {
    widgetApiPrisma.feedbackComment.updateMany.mockResolvedValue({ count: 0 });

    expect((await remove()).status).toBe(404);
  });
});

describe("the size of POST /api/v1/feedback/:id/comments", () => {
  function post(init: { body: BodyInit; headers?: Record<string, string> }) {
    return POST(
      widgetRequest(ROUTE_URL, { method: "POST", ...init }),
      routeParams,
    );
  }

  it.each(oversizedBodies(64 * 1024))(
    "refuses a body above 64 KiB that %s",
    async (_case, oversized) => {
      const response = await post(oversized());

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
      });
      expect(widgetApiPrisma.feedbackComment.create).not.toHaveBeenCalled();
    },
  );

  it("takes the longest comment, every character escaped", async () => {
    const body = `{"body":"${"\\u4f60".repeat(2000)}"}`;

    expect((await post({ body })).status).toBe(201);
  });
});

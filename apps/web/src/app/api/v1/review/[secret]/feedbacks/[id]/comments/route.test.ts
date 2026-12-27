/**
 * Contract tests for `POST` and `DELETE` of a comment on the review API: a
 * Reviewer of the Video comments on any of its Feedback, and deletes only
 * their own comment.
 */

import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockRateLimit,
  FEEDBACK_ID,
  feedbackRow,
  OTHER_REVIEWER_ID,
  OTHER_REVIEWER_SECRET,
  otherReviewerRow,
  resetReviewApiDoubles,
  REVIEWER_ID,
  reviewApiTables,
  reviewRequest,
  reviewRouteParams,
  reviewUrl,
  videoRow,
} from "../../../../_helpers/review-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { reviewApiPrisma } =
    await import("../../../../_helpers/review-api-test-doubles");
  return { prisma: reviewApiPrisma };
});

const { POST } = await import("./route");
const { DELETE } = await import("./[commentId]/route");

type Init = { reviewerSecret?: string | null };

function postComment(body: unknown, init: Init = {}, id = FEEDBACK_ID) {
  return POST(
    reviewRequest(reviewUrl(`/feedbacks/${id}/comments`), {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      ...init,
    }),
    reviewRouteParams({ id }),
  );
}

function deleteComment(commentId: string, init: Init = {}) {
  return DELETE(
    reviewRequest(
      reviewUrl(`/feedbacks/${FEEDBACK_ID}/comments/${commentId}`),
      {
        method: "DELETE",
        ...init,
      },
    ),
    reviewRouteParams({ id: FEEDBACK_ID, commentId }),
  );
}

beforeEach(() => {
  resetReviewApiDoubles();
  // Another Reviewer's Feedback: anyone on the Video may comment on it.
  reviewApiTables.feedbacks = [feedbackRow({ reviewerId: OTHER_REVIEWER_ID })];
  reviewApiTables.reviewers.push(otherReviewerRow());
});

describe("POST /api/v1/review/:secret/feedbacks/:id/comments", () => {
  it("stores the trimmed comment as the Reviewer's", async () => {
    const response = await postComment({ body: "  Looks better now.  " });

    expect(response.status).toBe(201);
    expect(reviewApiTables.comments).toEqual([
      {
        id: "comment_1",
        feedbackId: FEEDBACK_ID,
        body: "Looks better now.",
        authorKind: "reviewer",
        authorUserId: null,
        authorReviewerId: REVIEWER_ID,
      },
    ]);
  });

  it("takes a comment once the team has decided, so the answer can be asked about", async () => {
    reviewApiTables.feedbacks = [
      feedbackRow({ reviewerId: OTHER_REVIEWER_ID, status: "rejected" }),
    ];

    expect((await postComment({ body: "Why not?" })).status).toBe(201);
  });

  it("refuses a visitor who has not picked a name", async () => {
    const response = await postComment(
      { body: "Hi" },
      { reviewerSecret: null },
    );

    expect(response.status).toBe(401);
    expect(reviewApiTables.comments).toEqual([]);
  });

  it("refuses an empty or overlong comment", async () => {
    expect((await postComment({ body: "   " })).status).toBe(400);
    expect((await postComment({ body: "a".repeat(2001) })).status).toBe(400);
    expect(reviewApiTables.comments).toEqual([]);
  });

  it("answers 404 for a Feedback of another Video", async () => {
    reviewApiTables.feedbacks = [feedbackRow({ videoId: "video_2" })];

    const response = await postComment({ body: "Hi" });

    expect(response.status).toBe(404);
  });

  it("refuses while annotations are closed", async () => {
    reviewApiTables.videos = [videoRow({ annotationsOpen: false })];

    expect((await postComment({ body: "Hi" })).status).toBe(403);
  });

  it("answers 429 past the Reviewer's comment rate limit", async () => {
    blockRateLimit();

    expect((await postComment({ body: "Hi" })).status).toBe(429);
    expect(reviewApiTables.comments).toEqual([]);
  });
});

describe("DELETE /api/v1/review/:secret/feedbacks/:id/comments/:commentId", () => {
  beforeEach(() => {
    reviewApiTables.comments = [
      {
        id: "comment_own",
        feedbackId: FEEDBACK_ID,
        authorKind: "reviewer",
        authorReviewerId: REVIEWER_ID,
        body: "Mine",
        deletedAt: null,
      },
      {
        id: "comment_other",
        feedbackId: FEEDBACK_ID,
        authorKind: "reviewer",
        authorReviewerId: OTHER_REVIEWER_ID,
        body: "Theirs",
        deletedAt: null,
      },
    ];
  });

  it("clears the Reviewer's own comment and keeps its row", async () => {
    const response = await deleteComment("comment_own");

    expect(response.status).toBe(204);
    expect(reviewApiTables.comments[0]).toMatchObject({
      id: "comment_own",
      body: "",
      deletedAt: expect.any(Date) as Date,
    });
  });

  it("answers 404 for another Reviewer's comment and leaves it", async () => {
    const response = await deleteComment("comment_other");

    expect(response.status).toBe(404);
    expect(reviewApiTables.comments[1]).toMatchObject({ body: "Theirs" });
  });

  it("lets the other Reviewer delete theirs", async () => {
    const response = await deleteComment("comment_other", {
      reviewerSecret: OTHER_REVIEWER_SECRET,
    });

    expect(response.status).toBe(204);
  });
});

describe("the size of the body", () => {
  it.each(oversizedBodies(64 * 1024))(
    "refuses one above 64 KiB that %s",
    async (_case, oversized) => {
      const response = await POST(
        reviewRequest(reviewUrl(`/feedbacks/${FEEDBACK_ID}/comments`), {
          method: "POST",
          ...oversized(),
        }),
        reviewRouteParams({ id: FEEDBACK_ID }),
      );

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
        code: "request_too_large",
      });
    },
  );
});

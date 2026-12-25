/**
 * Contract tests for `GET /api/v1/review/:secret/feedbacks/:id/timeline`:
 * anyone with the link reads the timeline of a Feedback of its Video.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockRateLimit,
  FEEDBACK_ID,
  feedbackRow,
  resetReviewApiDoubles,
  REVIEWER_ID,
  reviewApiTables,
  reviewRequest,
  reviewRouteParams,
  reviewUrl,
} from "../../../../_helpers/review-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { reviewApiPrisma } =
    await import("../../../../_helpers/review-api-test-doubles");
  return { prisma: reviewApiPrisma };
});

const listFeedbackTimeline = vi.fn();
vi.mock("@/app/_domains/feedback/_services/list-feedback-timeline", () => ({
  listFeedbackTimeline,
}));

const { GET } = await import("./route");

function readTimeline(
  init: { reviewerSecret?: string | null } = {},
  id = FEEDBACK_ID,
) {
  return GET(
    reviewRequest(reviewUrl(`/feedbacks/${id}/timeline`), init),
    reviewRouteParams({ id }),
  );
}

beforeEach(() => {
  resetReviewApiDoubles();
  reviewApiTables.feedbacks = [feedbackRow()];
  listFeedbackTimeline.mockResolvedValue({ entries: [] });
});

describe("GET /api/v1/review/:secret/feedbacks/:id/timeline", () => {
  it("reads the timeline as the Reviewer of the browser", async () => {
    const response = await readTimeline();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ entries: [] });
    expect(listFeedbackTimeline).toHaveBeenCalledWith({
      feedbackId: FEEDBACK_ID,
      viewer: { kind: "reviewer", reviewerId: REVIEWER_ID },
    });
  });

  it("reads it without a Reviewer, so nothing is deletable", async () => {
    await readTimeline({ reviewerSecret: null });

    expect(listFeedbackTimeline).toHaveBeenCalledWith({
      feedbackId: FEEDBACK_ID,
      viewer: { kind: "reviewer", reviewerId: null },
    });
  });

  it("answers 404 for a Feedback of another Video", async () => {
    reviewApiTables.feedbacks = [feedbackRow({ videoId: "video_2" })];

    expect((await readTimeline()).status).toBe(404);
    expect(listFeedbackTimeline).not.toHaveBeenCalled();
  });

  it("answers 429 past the read rate limit", async () => {
    blockRateLimit();

    expect((await readTimeline()).status).toBe(429);
  });
});

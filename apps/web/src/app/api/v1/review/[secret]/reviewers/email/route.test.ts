/**
 * Contract tests for `POST /api/v1/review/:secret/reviewers/email`, the
 * client's ask for status emails on a Video.
 */

import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  resetReviewApiDoubles,
  REVIEWER_ID,
  reviewRequest,
  reviewRouteParams,
  reviewUrl,
} from "../../../_helpers/review-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { reviewApiPrisma } =
    await import("../../../_helpers/review-api-test-doubles");
  return { prisma: reviewApiPrisma };
});

const { updateReviewerEmail } = vi.hoisted(() => ({
  updateReviewerEmail: vi.fn(),
}));
vi.mock("@/app/_domains/status-email/_services/update-reviewer-email", () => ({
  updateReviewerEmail,
}));

const { POST } = await import("./route");

function askForEmails(
  body: unknown,
  init: { reviewerSecret?: string | null; secret?: string } = {},
) {
  return POST(
    reviewRequest(reviewUrl("/reviewers/email", init.secret), {
      method: "POST",
      reviewerSecret: init.reviewerSecret,
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "6.6.6.6, 203.0.113.7",
      },
    }),
    reviewRouteParams({}, init.secret),
  );
}

describe("POST /api/v1/review/:secret/reviewers/email", () => {
  beforeEach(() => {
    resetReviewApiDoubles();
    updateReviewerEmail.mockResolvedValue({
      emailState: "pending",
      confirmationSent: true,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("asks for a confirmation of the address for the browser's own Reviewer", async () => {
    const response = await askForEmails({ email: " client@example.test " });

    expect(response.status).toBe(200);
    const body: unknown = await response.json();
    // The address is not echoed back.
    expect(body).toEqual({ emailState: "pending" });
    expect(updateReviewerEmail).toHaveBeenCalledWith({
      reviewerId: REVIEWER_ID,
      email: "client@example.test",
      ip: "203.0.113.7",
    });
  });

  it("refuses a browser with no name on the Video", async () => {
    const response = await askForEmails(
      { email: "client@example.test" },
      { reviewerSecret: null },
    );

    expect(response.status).toBe(401);
    expect(updateReviewerEmail).not.toHaveBeenCalled();
  });

  it("refuses a Share link that was replaced", async () => {
    const response = await askForEmails(
      { email: "client@example.test" },
      { secret: "replaced_share_link_secret" },
    );

    expect(response.status).toBe(404);
    expect(updateReviewerEmail).not.toHaveBeenCalled();
  });

  it("refuses an address that is not one", async () => {
    const response = await askForEmails({ email: "not an address" });

    expect(response.status).toBe(400);
    expect(updateReviewerEmail).not.toHaveBeenCalled();
  });

  it("answers 429 once the confirmations are used up", async () => {
    updateReviewerEmail.mockRejectedValue(
      new PreconditionFailedError("Too many confirmation emails were sent."),
    );

    const response = await askForEmails({ email: "client@example.test" });

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toMatchObject({
      code: "too_many_confirmations",
    });
  });
});

describe("the size of the body", () => {
  beforeEach(() => {
    resetReviewApiDoubles();
  });

  it.each(oversizedBodies(64 * 1024))(
    "refuses one above 64 KiB that %s",
    async (_case, oversized) => {
      const response = await POST(
        reviewRequest(reviewUrl("/reviewers/email"), {
          method: "POST",
          ...oversized(),
        }),
        reviewRouteParams(),
      );

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
        code: "request_too_large",
      });
    },
  );
});

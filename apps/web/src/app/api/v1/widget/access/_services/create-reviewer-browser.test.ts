import { hashReviewerPin } from "@/app/_domains/project/_helpers/reviewer-pin";
import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReviewerBrowser } from "./create-reviewer-browser";

type FakeDb = NonNullable<Parameters<typeof createReviewerBrowser>[1]>;

function fakeDb(reviewer: { id: string } | null) {
  return {
    reviewer: { findFirst: vi.fn().mockResolvedValue(reviewer) },
    reviewerBrowser: { create: vi.fn().mockResolvedValue({ id: "browser_1" }) },
  } as unknown as FakeDb;
}

const input = { projectId: "project_1", pin: "K7M2" };

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createReviewerBrowser", () => {
  it("looks for the PIN among the active Reviewers of the Project only", async () => {
    const db = fakeDb(null);

    await expect(createReviewerBrowser(input, db)).resolves.toBeNull();

    expect(db.reviewer.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          projectId: "project_1",
          pinHash: hashReviewerPin("K7M2"),
          isActive: true,
        },
      }),
    );
    expect(db.reviewerBrowser.create).not.toHaveBeenCalled();
  });

  it("gives each browser a token of its own and stores only its hash", async () => {
    const db = fakeDb({ id: "reviewer_1" });

    const first = await createReviewerBrowser(input, db);
    const second = await createReviewerBrowser(input, db);

    expect(first?.reviewerToken).not.toBe(second?.reviewerToken);
    expect(db.reviewerBrowser.create).toHaveBeenNthCalledWith(1, {
      data: {
        reviewerId: "reviewer_1",
        tokenHash: crypto
          .createHash("sha256")
          .update(first!.reviewerToken)
          .digest("hex"),
      },
    });
  });
});

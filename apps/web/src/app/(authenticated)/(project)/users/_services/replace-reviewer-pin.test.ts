import {
  generateReviewerPin,
  hashReviewerPin,
  readReviewerPin,
} from "@/app/_domains/project/_helpers/reviewer-pin";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { replaceReviewerPin } from "./replace-reviewer-pin";

type FakeDb = NonNullable<Parameters<typeof replaceReviewerPin>[1]>;

type FakeReviewer = {
  projectId: string;
  videoId: string | null;
  pinEncrypted: string | null;
  project: { organizationId: string };
};

function fakeDb(
  reviewer: FakeReviewer | null,
  membership: { id: string } | null,
) {
  return {
    reviewer: {
      findUnique: vi.fn().mockResolvedValue(reviewer),
      // Nobody has the new PIN yet.
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue({ id: "reviewer_1" }),
    },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
  } as unknown as FakeDb;
}

type Update = {
  pinHash: string;
  pinEncrypted: string;
  token?: string;
  browsers?: unknown;
};

function readUpdate(db: FakeDb) {
  return vi.mocked(db.reviewer.update).mock.calls[0]![0].data as Update;
}

const input = { reviewerId: "reviewer_1", userId: "user_1" };
const project = { organizationId: "org_1" };
const withoutPin: FakeReviewer = {
  projectId: "project_1",
  videoId: null,
  pinEncrypted: null,
  project,
};

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("replaceReviewerPin", () => {
  it("reports an unknown reviewer as not found", async () => {
    await expect(
      replaceReviewerPin(input, fakeDb(null, { id: "member_1" })),
    ).rejects.toThrow(new NotFoundError("Reviewer not found."));
  });

  it("reports a Reviewer of a Video as not found and leaves its secret alone", async () => {
    const db = fakeDb(
      { ...withoutPin, videoId: "video_1" },
      { id: "member_1" },
    );

    await expect(replaceReviewerPin(input, db)).rejects.toThrow(
      new NotFoundError("Reviewer not found."),
    );
    expect(db.reviewer.update).not.toHaveBeenCalled();
  });

  it("refuses a caller who is not an owner or an admin of the reviewer's organization", async () => {
    const db = fakeDb(withoutPin, null);

    await expect(replaceReviewerPin(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: {
        organizationId: "org_1",
        userId: "user_1",
        role: { in: ["owner", "admin"] },
      },
    });
    expect(db.reviewer.update).not.toHaveBeenCalled();
  });

  it("switches off every browser of the PIN it replaces", async () => {
    const previous = generateReviewerPin();
    const db = fakeDb(
      { ...withoutPin, pinEncrypted: previous.encrypted },
      { id: "member_1" },
    );

    await replaceReviewerPin(input, db);

    const update = readUpdate(db);
    const pin = readReviewerPin(update.pinEncrypted);
    expect(pin).toMatch(/^\w{4}$/);
    expect(update.pinHash).toBe(hashReviewerPin(pin!));
    expect(update.token).toMatch(/^[0-9a-f]{64}$/);
    expect(update.browsers).toEqual({ deleteMany: {} });
  });

  it("leaves the browsers of an older link on when it gives a first PIN", async () => {
    const db = fakeDb(withoutPin, { id: "member_1" });

    await replaceReviewerPin(input, db);

    expect(Object.keys(readUpdate(db)).sort()).toEqual([
      "pinEncrypted",
      "pinHash",
    ]);
  });
});

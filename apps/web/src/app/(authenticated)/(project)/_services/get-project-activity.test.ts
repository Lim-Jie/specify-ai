import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { getProjectActivity } from "./get-project-activity";

type FakeDb = NonNullable<Parameters<typeof getProjectActivity>[1]>;

const input = { projectId: "project_1", userId: "user_1" };
const EMPTY = { _count: { _all: 0 }, _max: { updatedAt: null } };
const changes = (count: number, updatedAt: string) => ({
  _count: { _all: count },
  _max: { updatedAt: new Date(updatedAt) },
});

function fakeDb({
  project = { organizationId: "org_1" } as object | null,
  member = { id: "member_1" } as object | null,
  feedback = EMPTY as object,
  comments = { _all: 0, deletedAt: 0 },
} = {}) {
  return {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    feedback: { aggregate: vi.fn().mockResolvedValue(feedback) },
    voiceConversation: { aggregate: vi.fn().mockResolvedValue(EMPTY) },
    feedbackComment: {
      aggregate: vi.fn().mockResolvedValue({ _count: comments }),
    },
  } as unknown as FakeDb;
}

describe("getProjectActivity", () => {
  it("reports an unknown Project as not found", async () => {
    await expect(
      getProjectActivity(input, fakeDb({ project: null })),
    ).rejects.toThrow(NotFoundError);
  });

  it("refuses someone outside the Project's Organization", async () => {
    await expect(
      getProjectActivity(input, fakeDb({ member: null })),
    ).rejects.toThrow(ForbiddenError);
  });

  it("differs after a new, an edited and a deleted Feedback", async () => {
    const versions = await Promise.all(
      [
        EMPTY,
        changes(1, "2026-03-03T10:00:00.000Z"),
        changes(1, "2026-03-03T10:00:00.001Z"),
        changes(2, "2026-03-03T10:00:00.001Z"),
      ].map((feedback) => getProjectActivity(input, fakeDb({ feedback }))),
    );
    expect(new Set(versions.map(({ feedback }) => feedback)).size).toBe(4);
    expect(new Set(versions.map((v) => v.conversations)).size).toBe(1);
  });

  it("differs after a comment on a Feedback and after its deletion", async () => {
    const versions = await Promise.all(
      [
        { _all: 0, deletedAt: 0 },
        { _all: 1, deletedAt: 0 },
        { _all: 1, deletedAt: 1 },
      ].map((comments) => getProjectActivity(input, fakeDb({ comments }))),
    );
    expect(new Set(versions.map(({ feedback }) => feedback)).size).toBe(3);
  });
});

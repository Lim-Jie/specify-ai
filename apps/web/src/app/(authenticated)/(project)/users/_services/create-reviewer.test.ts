import {
  hashReviewerPin,
  readReviewerPin,
} from "@/app/_domains/project/_helpers/reviewer-pin";
import { ForbiddenError, NotFoundError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReviewer } from "./create-reviewer";

type FakeDb = NonNullable<Parameters<typeof createReviewer>[1]>;

function fakeDb(
  project: { organizationId: string } | null,
  membership: { id: string } | null,
  /** How many of the PINs it makes up somebody has already. */
  takenPins = 0,
) {
  const findFirst = vi.fn().mockResolvedValue(null);
  for (let index = 0; index < takenPins; index += 1) {
    findFirst.mockResolvedValueOnce({ id: "somebody" });
  }
  return {
    project: { findUnique: vi.fn().mockResolvedValue(project) },
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
    reviewer: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst,
      create: vi
        .fn()
        .mockImplementation(({ data }: { data: { name: string } }) =>
          Promise.resolve({ id: "reviewer_1", name: data.name }),
        ),
    },
  } as unknown as FakeDb;
}

const input = { projectId: "project_1", name: "Marie", userId: "user_1" };
const project = { organizationId: "org_1" };

type Stored = { token: string; pinHash: string; pinEncrypted: string };

function readStored(db: FakeDb) {
  return vi.mocked(db.reviewer.create).mock.calls[0]![0].data as Stored;
}

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createReviewer", () => {
  it("reports an unknown project as not found", async () => {
    await expect(
      createReviewer(input, fakeDb(null, { id: "member_1" })),
    ).rejects.toThrow(new NotFoundError("Project not found."));
  });

  it("refuses a caller who is not an owner or an admin of the organization", async () => {
    const db = fakeDb(project, null);

    await expect(createReviewer(input, db)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
    expect(db.member.findFirst).toHaveBeenCalledWith({
      where: {
        organizationId: "org_1",
        userId: "user_1",
        role: { in: ["owner", "admin"] },
      },
    });
  });

  it("stores a PIN that can be looked up and shown, and never in clear", async () => {
    const db = fakeDb(project, { id: "member_1" });

    await expect(createReviewer(input, db)).resolves.toEqual({
      id: "reviewer_1",
      name: "Marie",
    });

    const stored = readStored(db);
    const pin = readReviewerPin(stored.pinEncrypted);
    expect(pin).toMatch(/^\w{4}$/);
    expect(stored.pinHash).toBe(hashReviewerPin(pin!));
    expect(Object.values(stored)).not.toContain(pin);
  });

  it("makes up another PIN while somebody in the project has it", async () => {
    const db = fakeDb(project, { id: "member_1" }, 2);

    await createReviewer(input, db);

    expect(db.reviewer.findFirst).toHaveBeenCalledTimes(3);
    expect(db.reviewer.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { projectId: "project_1", pinHash: readStored(db).pinHash },
      }),
    );
  });
});

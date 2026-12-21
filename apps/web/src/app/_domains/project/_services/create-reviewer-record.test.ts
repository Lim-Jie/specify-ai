import { describe, expect, it, vi } from "vitest";
import { createReviewerRecord } from "./create-reviewer-record";

type FakeDb = NonNullable<Parameters<typeof createReviewerRecord>[1]>;

const input = { projectId: "project_1", name: "Marie", token: "hash" };

function fakeDb({
  taken = [],
  winner = null,
}: {
  taken?: (number | null)[];
  winner?: { id: string } | null;
} = {}) {
  return {
    reviewer: {
      findMany: vi
        .fn()
        .mockResolvedValue(taken.map((colorSlot) => ({ colorSlot }))),
      findFirst: vi.fn().mockResolvedValue(winner),
      create: vi.fn(({ data }) => Promise.resolve({ id: "new", ...data })),
    },
  } as unknown as FakeDb;
}

describe("createReviewerRecord", () => {
  it("stores a colour nobody else in the Project has", async () => {
    const taken = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null];
    const db = fakeDb({ taken });

    await expect(createReviewerRecord(input, db)).resolves.toMatchObject({
      name: "Marie",
      colorSlot: 11,
    });
    expect(db.reviewer.findMany).toHaveBeenCalledWith({
      where: { projectId: "project_1" },
      select: { colorSlot: true },
    });
  });

  it("tries again when another request took the colour", async () => {
    const db = fakeDb({ winner: { id: "other" } });
    vi.mocked(db.reviewer.create).mockRejectedValueOnce(new Error("conflict"));

    await expect(createReviewerRecord(input, db)).resolves.toMatchObject({
      name: "Marie",
    });
    expect(db.reviewer.create).toHaveBeenCalledTimes(2);
  });

  it("throws any other failure at once", async () => {
    const db = fakeDb();
    vi.mocked(db.reviewer.create).mockRejectedValue(new Error("name taken"));

    await expect(createReviewerRecord(input, db)).rejects.toThrow("name taken");
    expect(db.reviewer.create).toHaveBeenCalledTimes(1);
  });

  it("gives up when the colour is taken every time", async () => {
    const db = fakeDb({ winner: { id: "other" } });
    vi.mocked(db.reviewer.create).mockRejectedValue(new Error("conflict"));

    await expect(createReviewerRecord(input, db)).rejects.toThrow("conflict");
    expect(db.reviewer.create).toHaveBeenCalledTimes(5);
  });
});

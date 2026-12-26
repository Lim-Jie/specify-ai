import type { prisma } from "@workspace/db";
import { describe, expect, it, vi } from "vitest";
import { createImportReviewer } from "./create-import-reviewer";

function fakeDb() {
  const db = {
    reviewer: {
      findFirst: vi.fn(async () => ({ id: "reviewer_same_name", name: "Ana" })),
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: { data: { name: string } }) => ({
        id: "reviewer_new",
        name: data.name,
        email: null,
        token: "hash",
        pinHash: null,
      })),
    },
  };
  return { db, client: db as unknown as typeof prisma };
}

describe("createImportReviewer", () => {
  it("creates a Reviewer of its own, never joining one by its name", async () => {
    const { db, client } = fakeDb();

    await expect(
      createImportReviewer("project_1", "Ana", client),
    ).resolves.toEqual({ id: "reviewer_new", name: "Ana" });
    expect(db.reviewer.findFirst).not.toHaveBeenCalled();
    expect(db.reviewer.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ projectId: "project_1", name: "Ana" }),
    });
  });
});

import type { prisma } from "@workspace/db";
import { describe, expect, it, vi } from "vitest";
import { upsertImportReviewer } from "./upsert-import-reviewer";

function fakeDb(existing: { id: string; name: string } | null) {
  const db = {
    reviewer: {
      findFirst: vi.fn(async () => existing),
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

describe("upsertImportReviewer", () => {
  it("reuses only a Reviewer like an imported one: no Video, no PIN, no address", async () => {
    const { db, client } = fakeDb({ id: "reviewer_1", name: "Ana" });

    await expect(
      upsertImportReviewer("project_1", "Ana", client),
    ).resolves.toEqual({ id: "reviewer_1", name: "Ana" });
    expect(db.reviewer.findFirst).toHaveBeenCalledWith({
      where: {
        projectId: "project_1",
        name: "Ana",
        videoId: null,
        pinHash: null,
        email: null,
      },
      select: { id: true, name: true },
    });
  });

  it("creates a Reviewer otherwise, and answers its id and name only", async () => {
    const { client } = fakeDb(null);

    await expect(
      upsertImportReviewer("project_1", "Ana", client),
    ).resolves.toEqual({ id: "reviewer_new", name: "Ana" });
  });
});

import { NotFoundError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { createVoiceUsage } from "./create-voice-usage";

type Db = NonNullable<Parameters<typeof createVoiceUsage>[1]>;

const turn = {
  conversationId: "conversation_1",
  id: "4f0c7f0e-3d7e-4f59-9a43-6f6a3c1de001",
  role: "developer" as const,
  model: "claude-opus-5-5",
  effort: "low" as const,
  inputTokens: 1,
  outputTokens: 2,
  cacheReadTokens: 3,
  cacheCreationTokens: 4,
  apiEquivalentUsd: 0.01,
  firstTextMs: 900,
  durationMs: 2000,
  plan: { status: "allowed" as const, windows: [] },
};

function fakeDb({ stored = 1, turnsToday = 1, isKnown = true } = {}) {
  const client = {
    voiceConversation: {
      findUnique: vi
        .fn()
        .mockResolvedValue(
          isKnown
            ? { projectId: "project_1", project: { organizationId: "org_1" } }
            : null,
        ),
    },
    voiceUsage: {
      createMany: vi.fn().mockResolvedValue({ count: stored }),
      count: vi.fn().mockResolvedValue(turnsToday),
    },
    voiceSettings: {
      upsert: vi.fn(),
      findUnique: vi.fn().mockResolvedValue(null),
    },
    usageSettings: { findUnique: vi.fn().mockResolvedValue(null) },
    organization: { findUnique: vi.fn().mockResolvedValue(null) },
    $transaction: (run: (tx: unknown) => unknown) => run(client),
  };
  return client;
}
const run = (client: ReturnType<typeof fakeDb>, usage = {}) =>
  createVoiceUsage({ ...turn, ...usage }, client as unknown as Db);

describe("createVoiceUsage", () => {
  it("counts a turn under the conversation's Project", async () => {
    const db = fakeDb();
    expect(await run(db)).toEqual({
      allowance: { allowed: true, reason: null },
    });
    expect(db.voiceUsage.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          id: turn.id,
          projectId: "project_1",
          role: "developer",
        }),
      ],
      skipDuplicates: true,
    });
    expect(db.voiceSettings.upsert).toHaveBeenCalledOnce();
  });

  it("keeps a cost that is not known as such, and not as nothing", async () => {
    const db = fakeDb();
    await run(db, { model: "gpt-6.1", apiEquivalentUsd: null, plan: null });
    expect(db.voiceUsage.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [expect.objectContaining({ apiEquivalentUsd: null })],
      }),
    );
    expect(db.voiceSettings.upsert).not.toHaveBeenCalled();
  });

  it("does not store the plan again for a turn sent twice", async () => {
    const db = fakeDb({ stored: 0 });
    await run(db);
    expect(db.voiceSettings.upsert).not.toHaveBeenCalled();
  });

  it("answers that the limit is reached", async () => {
    const { allowance } = await run(fakeDb({ turnsToday: 300 }));
    expect(allowance.allowed).toBe(false);
    expect(allowance.reason).toContain("today's limit");
  });

  it("refuses an unknown conversation", async () => {
    await expect(run(fakeDb({ isKnown: false }))).rejects.toThrow(
      NotFoundError,
    );
  });
});

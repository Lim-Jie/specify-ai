import { anthropicKeyCipher } from "@/app/_domains/voice/_services/anthropic-key-crypto";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execFile = vi.hoisted(() => vi.fn());

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("node:child_process", () => ({ execFile }));

import { getClaudeConnection } from "./get-claude-connection";

type FakeDb = NonNullable<Parameters<typeof getClaudeConnection>[1]>;

const KEY = "sk-ant-api03-a-key-nobody-may-read-WXYZ";
const input = { organizationId: "org_1", userId: "user_1" };
const savedAt = new Date("2026-12-22T10:00:00.000Z");
const PLAN = {
  status: "allowed",
  windows: [
    {
      name: "five_hour",
      utilization: 0.25,
      resetsAt: "2026-12-22T14:00:00.000Z",
    },
  ],
};
const REPORTED_AT = new Date("2026-12-22T09:00:00.000Z");

const storedKey = () => ({
  ciphertext: anthropicKeyCipher.encrypt(KEY),
  lastFour: "WXYZ",
  updatedAt: savedAt,
});

function fakeDb({
  role = "owner" as string | null,
  key = null as ReturnType<typeof storedKey> | null,
  subscriptionRemovedAt = null as Date | null,
} = {}) {
  return {
    member: {
      findFirst: vi.fn().mockResolvedValue(role ? { role } : null),
    },
    anthropicApiKey: { findUnique: vi.fn().mockResolvedValue(key) },
    organization: {
      findUnique: vi.fn().mockResolvedValue({
        claudeSubscriptionRemovedAt: subscriptionRemovedAt,
      }),
    },
    voiceSettings: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ planUsage: PLAN, planUsageAt: REPORTED_AT }),
    },
  } as unknown as FakeDb;
}

/** What Claude Code prints, and whether it exits with a failure. */
function claudeCodePrints(output: string, fails = false) {
  execFile.mockImplementation(
    (
      _file: string,
      _args: string[],
      _options: object,
      done: (error: Error | null, stdout: string) => void,
    ) => done(fails ? new Error("exit 1") : null, output),
  );
}

describe("getClaudeConnection", () => {
  beforeEach(() => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
    // A local instance, as `pnpm dev:all` runs it.
    vi.stubEnv("BASE_URL", "http://localhost:3100");
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
    vi.stubEnv("VOICE_CLAUDE_CODE_PATH", undefined);
    claudeCodePrints('{"loggedIn":true,"subscriptionType":"max"}');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("refuses someone outside the Organization", async () => {
    await expect(
      getClaudeConnection(input, fakeDb({ role: null })),
    ).rejects.toThrow(ForbiddenError);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("gives the last four of the key and nothing more of it", async () => {
    const key = storedKey();
    const result = await getClaudeConnection(input, fakeDb({ key }));

    expect(result).toMatchObject({
      apiKey: { lastFour: "WXYZ", savedAt, isReadable: true },
      canUpdate: true,
      canStore: true,
    });
    const sent = JSON.stringify(result);
    expect(sent).not.toContain("nobody-may-read");
    expect(sent).not.toContain(key.ciphertext);
  });

  it("lets a member see the connection but not change it", async () => {
    const result = await getClaudeConnection(input, fakeDb({ role: "member" }));
    expect(result).toMatchObject({ apiKey: null, canUpdate: false });
  });

  it("says when the encryption key no longer matches", async () => {
    const key = storedKey();
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    const { apiKey } = await getClaudeConnection(input, fakeDb({ key }));
    expect(apiKey?.isReadable).toBe(false);
  });

  it("asks Claude Code for the sign-in, and gives the plan's usage", async () => {
    const { claudeSubscription } = await getClaudeConnection(input, fakeDb());
    expect(claudeSubscription).toEqual({
      isRemoved: false,
      status: { isSignedIn: true, plan: "Max" },
      planUsage: PLAN,
      planUsageAt: REPORTED_AT,
    });
    expect(execFile).toHaveBeenCalledWith(
      "claude",
      ["auth", "status", "--json"],
      expect.objectContaining({ timeout: 5000 }),
      expect.any(Function),
    );
  });

  it("asks the Claude Code that the voice agent runs, when named", async () => {
    vi.stubEnv("VOICE_CLAUDE_CODE_PATH", "/sdk/claude");
    await getClaudeConnection(input, fakeDb());
    expect(execFile).toHaveBeenCalledWith(
      "/sdk/claude",
      ["auth", "status", "--json"],
      expect.anything(),
      expect.any(Function),
    );
  });

  it("does not ask Claude Code in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { claudeSubscription } = await getClaudeConnection(input, fakeDb());
    expect(claudeSubscription).toBeNull();
    expect(execFile).not.toHaveBeenCalled();
  });

  it("does not ask Claude Code on a server, whatever its build", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    const { claudeSubscription } = await getClaudeConnection(input, fakeDb());
    expect(claudeSubscription).toBeNull();
    expect(execFile).not.toHaveBeenCalled();
  });

  it("says the subscription was removed, without asking Claude Code", async () => {
    const db = fakeDb({ subscriptionRemovedAt: savedAt });
    const { claudeSubscription } = await getClaudeConnection(input, db);
    expect(claudeSubscription).toEqual({ isRemoved: true });
    expect(execFile).not.toHaveBeenCalled();
  });

  it("reads a signed-out status that comes with a failing exit", async () => {
    claudeCodePrints('{"loggedIn":false}', true);
    const { claudeSubscription } = await getClaudeConnection(input, fakeDb());
    expect(
      claudeSubscription?.isRemoved === false && claudeSubscription.status,
    ).toEqual({
      isSignedIn: false,
      plan: null,
    });
  });

  it("has no status when Claude Code is missing", async () => {
    claudeCodePrints("", true);
    const { claudeSubscription } = await getClaudeConnection(input, fakeDb());
    expect(claudeSubscription).toMatchObject({ status: null });
  });
});

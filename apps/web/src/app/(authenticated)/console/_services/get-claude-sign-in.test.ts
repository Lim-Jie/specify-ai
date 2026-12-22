import {
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execFile = vi.hoisted(() => vi.fn());

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("node:child_process", () => ({ execFile }));

import { getClaudeSignIn } from "./get-claude-sign-in";

type FakeDb = NonNullable<Parameters<typeof getClaudeSignIn>[1]>;

const input = { organizationId: "org_1", userId: "user_1" };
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

function fakeDb({ isMember = true, hasKey = false } = {}) {
  return {
    member: {
      findFirst: vi.fn().mockResolvedValue(isMember ? { id: "m_1" } : null),
    },
    anthropicApiKey: {
      findUnique: vi
        .fn()
        .mockResolvedValue(hasKey ? { organizationId: "org_1" } : null),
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

describe("getClaudeSignIn", () => {
  beforeEach(() => {
    claudeCodePrints('{"loggedIn":true,"subscriptionType":"max"}');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("refuses someone outside the Organization", async () => {
    await expect(
      getClaudeSignIn(input, fakeDb({ isMember: false })),
    ).rejects.toThrow(ForbiddenError);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("does not ask Claude Code in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(getClaudeSignIn(input, fakeDb())).rejects.toThrow(
      PreconditionFailedError,
    );
    expect(execFile).not.toHaveBeenCalled();
  });

  it("asks Claude Code, and gives the plan's usage", async () => {
    expect(await getClaudeSignIn(input, fakeDb())).toEqual({
      status: { isSignedIn: true, plan: "Max" },
      isInUse: true,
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

  it("is not in use while the Organization has an API key", async () => {
    const { isInUse } = await getClaudeSignIn(input, fakeDb({ hasKey: true }));
    expect(isInUse).toBe(false);
  });

  it("reads a signed-out status that comes with a failing exit", async () => {
    claudeCodePrints('{"loggedIn":false}', true);
    const { status } = await getClaudeSignIn(input, fakeDb());
    expect(status).toEqual({ isSignedIn: false, plan: null });
  });

  it("has no status when Claude Code is missing", async () => {
    claudeCodePrints("", true);
    const { status } = await getClaudeSignIn(input, fakeDb());
    expect(status).toBeNull();
  });
});

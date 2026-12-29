import { ForbiddenError } from "@/server/errors/domain-errors";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { makeAssistantDb } from "../_helpers/assistant-db-test-double";
import { getGrokStatus } from "./get-grok-status";

type Db = NonNullable<Parameters<typeof getGrokStatus>[1]>;

const signIn = { isSignedIn: true, plan: "SuperGrok" };

function setUp(role: string | null) {
  const readSignIn = vi.fn(() => Promise.resolve(signIn));
  const { db } = makeAssistantDb({ role });
  const person = { organizationId: "org_1", userId: "user_1" };
  const run = () => getGrokStatus(person, db as unknown as Db, readSignIn);
  return { run, readSignIn };
}

describe("getGrokStatus", () => {
  it("tells a member how the program is signed in", async () => {
    expect(await setUp("member").run()).toEqual({ signIn });
  });

  it("starts no program for somebody outside the Organization", async () => {
    const { run, readSignIn } = setUp(null);
    await expect(run()).rejects.toThrow(ForbiddenError);
    expect(readSignIn).not.toHaveBeenCalled();
  });
});

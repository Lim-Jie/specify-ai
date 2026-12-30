import type { AiSignIn } from "@workspace/voice-protocol";
import { describe, expect, it, vi } from "vitest";

import { PlanSignIn } from "./plan-sign-in.js";

const inMinutes = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000).toISOString();

function plan(accessToken: string | null, minutes: number) {
  const expiresAt = accessToken === null ? null : inMinutes(minutes);
  return { accessToken, expiresAt, provider: "openai" } as const;
}

function setUp(
  login: ReturnType<typeof plan>,
  answer: () => Promise<AiSignIn | null>,
) {
  const askAgain = vi.fn(answer);
  const onLog = vi.fn();
  const signIn = new PlanSignIn({
    login: { kind: "plan", ...login },
    askAgain,
    onLog,
  });
  return { signIn, askAgain, onLog };
}

const renewed = () =>
  Promise.resolve({ kind: "subscription", ...plan("new", 60) } as const);

describe("PlanSignIn", () => {
  it("uses its token for as long as that lives", async () => {
    const { signIn, askAgain } = setUp(plan("first", 6), renewed);
    expect(await signIn.token()).toBe("first");
    expect(askAgain).not.toHaveBeenCalled();
  });

  it("asks once for a new one when it is about to expire", async () => {
    const { signIn, askAgain } = setUp(plan("first", 4), renewed);
    expect(await Promise.all([signIn.token(), signIn.token()])).toEqual([
      "new",
      "new",
    ]);
    expect(await signIn.token()).toBe("new");
    expect(askAgain).toHaveBeenCalledOnce();
  });

  it("goes on with a token that still lives when the dashboard is away", async () => {
    const away = () => Promise.reject(new Error("Away."));
    const { signIn, onLog } = setUp(plan("first", 4), away);
    expect(await signIn.token()).toBe("first");
    expect(onLog).toHaveBeenCalledOnce();
    const expired = setUp(plan("first", -1), away);
    await expect(expired.signIn.token()).rejects.toThrow("Away.");
  });

  it("says when somebody has to sign in again, and sees that they did", async () => {
    const answers = [plan(null, 0), plan("new", 60)];
    const { signIn } = setUp(plan(null, 0), () =>
      Promise.resolve({
        kind: "subscription",
        ...(answers.shift() ?? plan(null, 0)),
      }),
    );
    await expect(signIn.token()).rejects.toMatchObject({
      failure: "authentication_failed",
    });
    expect(await signIn.token()).toBe("new");
  });

  it("stops at once when the sign-in was removed", async () => {
    const { signIn } = setUp(plan("first", 4), () => Promise.resolve(null));
    await expect(signIn.token()).rejects.toMatchObject({
      failure: "not_connected",
    });
  });
});

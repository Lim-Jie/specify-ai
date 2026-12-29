import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WebClient } from "./web-client.js";

function setUp(...statuses: number[]) {
  const bodies: unknown[] = [];
  const fetchFn = vi.fn((_: unknown, init?: RequestInit) => {
    bodies.push(JSON.parse(init?.body as string));
    const status = statuses.shift() ?? 204;
    return Promise.resolve(new Response(null, { status }));
  });
  const onError = vi.fn();
  const web = new WebClient({
    url: "http://web.test",
    secret: "shared",
    conversationId: "c1",
    onError,
    fetchFn,
  });
  return { web, fetchFn, onError, bodies };
}

const MESSAGE = {
  id: "00000000-0000-4000-8000-000000000001",
  role: "user",
  text: "Hello.",
  at: "2026-12-19T00:00:00.000Z",
} as const;

describe("WebClient", () => {
  it("sends the same message again when the web app failed", async () => {
    const { web, fetchFn, onError, bodies } = setUp(500, 204);
    web.logMessage(MESSAGE);
    await web.flush();
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(bodies[0]).toEqual(bodies[1]);
    expect(onError).not.toHaveBeenCalled();
  });

  describe("asked for the sign-in as it is now", () => {
    const ask = (answer: Response) => {
      const fetchFn = vi.fn(() => Promise.resolve(answer));
      const web = new WebClient({
        url: "http://web.test",
        secret: "shared",
        conversationId: "c1",
        onError: vi.fn(),
        fetchFn,
      });
      return { signIn: web.signIn(), fetchFn };
    };

    it("brings the new token, or that there is none any more", async () => {
      const ai = {
        kind: "subscription",
        provider: "openai",
        accessToken: "made-up-token",
        expiresAt: "2026-12-30T12:00:00.000Z",
      };
      const { signIn, fetchFn } = ask(Response.json({ ai }));
      expect(await signIn).toEqual(ai);
      expect(fetchFn).toHaveBeenCalledWith(
        "http://web.test/api/internal/voice/conversations/c1/sign-in",
        expect.objectContaining({ method: "GET" }),
      );
      expect(await ask(Response.json({ ai: null })).signIn).toBeNull();
    });

    it("never repeats an answer it can't read", async () => {
      const { signIn } = ask(new Response('{"accessToken": "made-up-token",}'));
      await expect(signIn).rejects.toThrow("something else");
      await expect(signIn).rejects.not.toThrow("made-up-token");
    });
  });

  it("reports a refusal once and goes on with the next write", async () => {
    const { web, fetchFn, onError } = setUp(400, 204);
    web.logMessage(MESSAGE);
    web.update({ ended: { reason: "user_left" } });
    await web.flush();
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  describe("while the dashboard restarts", () => {
    const USAGE = {
      id: "00000000-0000-4000-8000-000000000002",
      role: "consultant",
      model: "claude-sonnet-5-5",
      effort: "low",
      inputTokens: 10,
      outputTokens: 5,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
      apiEquivalentUsd: 0.01,
      firstTextMs: 800,
      durationMs: 2_000,
    } as const;
    const ALLOWANCE = { allowed: true, reason: null };

    /** Answers 503 until `downMs` have passed, as a restart does. */
    function setUpRestart(downMs: number) {
      const backAt = Date.now() + downMs;
      const fetchFn = vi.fn(() =>
        Promise.resolve(
          Date.now() < backAt
            ? new Response(null, { status: 503 })
            : Response.json({ allowance: ALLOWANCE }),
        ),
      );
      const onError = vi.fn();
      const web = new WebClient({
        url: "http://web.test",
        secret: "shared",
        conversationId: "c1",
        onError,
        fetchFn,
      });
      return { web, fetchFn, onError };
    }

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    async function settle(web: WebClient) {
      const flushed = web.flush();
      await vi.runAllTimersAsync();
      await flushed;
    }

    it("records the usage once the dashboard is back", async () => {
      const { web, onError } = setUpRestart(60_000);
      const onAllowance = vi.fn();
      web.recordUsage(USAGE, onAllowance);
      await settle(web);
      expect(onAllowance).toHaveBeenCalledWith(ALLOWANCE);
      expect(onError).not.toHaveBeenCalled();
    });

    it("tells the dashboard the conversation ended once it is back", async () => {
      const { web, fetchFn, onError } = setUpRestart(60_000);
      web.update({ ended: { reason: "user_left" } });
      await settle(web);
      expect(fetchFn).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.objectContaining({ method: "PATCH" }),
      );
      expect(onError).not.toHaveBeenCalled();
    });

    it("gives the usage up when the dashboard stays away", async () => {
      const { web, onError } = setUpRestart(Infinity);
      const startedAt = Date.now();
      web.recordUsage(USAGE, vi.fn());
      await settle(web);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(Date.now() - startedAt).toBeLessThanOrEqual(120_000);
    });

    it("drops a line of the log after a few tries", async () => {
      const { web, fetchFn, onError } = setUpRestart(60_000);
      web.logMessage(MESSAGE);
      await settle(web);
      expect(fetchFn).toHaveBeenCalledTimes(3);
      expect(onError).toHaveBeenCalledTimes(1);
    });
  });
});

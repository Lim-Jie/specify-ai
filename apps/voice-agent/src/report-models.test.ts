import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const claude = vi.hoisted(() => ({
  listApiModels: vi.fn(),
  listSubscriptionModels: vi.fn(),
}));
vi.mock("./claude/claude-models.js", () => claude);

import { readConfig } from "./config.js";
import { reportModels } from "./report-models.js";

const ENV = {
  LIVEKIT_URL: "ws://localhost:7880",
  LIVEKIT_API_KEY: "devkey",
  LIVEKIT_API_SECRET: "secret",
  WEB_INTERNAL_URL: "http://web.test",
  VOICE_SERVICE_SECRET: "shared",
};
const OPUS = { id: "claude-opus-5-5", name: "Opus 5.5" };
const HAIKU = { id: "claude-haiku-5-5", name: "Haiku 5.5" };
const MINUTE_MS = 60_000;

const send = vi.fn<typeof fetch>();
const sent = () =>
  send.mock.calls.map(([, init]) => JSON.parse(init?.body as string) as object);

async function report(env: NodeJS.ProcessEnv = {}) {
  void reportModels(readConfig({ ...ENV, ...env }));
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", send);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  send.mockImplementation(() =>
    Promise.resolve(new Response(null, { status: 204 })),
  );
  claude.listSubscriptionModels.mockResolvedValue([OPUS]);
  claude.listApiModels.mockResolvedValue([HAIKU]);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("reportModels", () => {
  it("tells the dashboard what each sign-in offers, and again every hour", async () => {
    await report({ ANTHROPIC_API_KEY: "sk-ant-server" });
    expect(sent()).toEqual([
      { subscription: [OPUS], server: [HAIKU], speech: null },
    ]);
    expect(send).toHaveBeenCalledWith(
      "http://web.test/api/internal/voice/models",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          authorization: "Bearer shared",
        }) as object,
      }),
    );
    await vi.advanceTimersByTimeAsync(59 * MINUTE_MS);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(MINUTE_MS);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("asks for no subscription in production, and for no key without one", async () => {
    await report({ NODE_ENV: "production" });
    expect(sent()).toEqual([{ subscription: [], server: [], speech: null }]);
    expect(claude.listSubscriptionModels).not.toHaveBeenCalled();
    expect(claude.listApiModels).not.toHaveBeenCalled();
  });

  it("says what it listens with, and never the key", async () => {
    await report({ SONIOX_API_KEY: "made-up-key" });
    expect(sent()).toMatchObject([{ speech: "soniox" }]);
    expect(JSON.stringify(sent())).not.toContain("made-up-key");
  });

  it("says when Claude does not answer, and asks again soon", async () => {
    claude.listSubscriptionModels.mockRejectedValueOnce(new Error("No start."));
    await report();
    expect(sent()).toEqual([{ subscription: null, server: [], speech: null }]);
    await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
    expect(sent()[1]).toEqual({
      subscription: [OPUS],
      server: [],
      speech: null,
    });
  });

  it("waits for the dashboard, and asks Claude only once", async () => {
    send.mockRejectedValueOnce(new TypeError("fetch failed"));
    send.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await report();
    await vi.advanceTimersByTimeAsync(MINUTE_MS);
    expect(send).toHaveBeenCalledTimes(3);
    expect(claude.listSubscriptionModels).toHaveBeenCalledTimes(1);
  });
});

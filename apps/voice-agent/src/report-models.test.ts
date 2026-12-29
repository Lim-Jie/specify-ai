import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const claude = vi.hoisted(() => ({
  listApiModels: vi.fn(),
  listSubscriptionModels: vi.fn(),
}));
vi.mock("./claude/claude-models.js", () => claude);
const grok = vi.hoisted(() => ({ readGrokOffer: vi.fn() }));
vi.mock("./grok/grok-offer.js", () => grok);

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
const GROK = { id: "grok-4.3", name: "Grok 4.3" };
const HAIKU = { id: "claude-haiku-5-5", name: "Haiku 5.5" };
const MINUTE_MS = 60_000;

const send = vi.fn<typeof fetch>();
const sent = () =>
  send.mock.calls.map(([, init]) => JSON.parse(init?.body as string) as object);

async function report(env: NodeJS.ProcessEnv = {}) {
  reportModels(readConfig({ ...ENV, ...env }));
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
  // Still at its check, as it is for the first seconds.
  grok.readGrokOffer.mockReturnValue(new Promise(() => undefined));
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
    expect(sent()).toEqual([
      {
        subscription: [],
        server: [],
        grok: [],
        grokRefused: false,
        speech: null,
      },
    ]);
    expect(grok.readGrokOffer).not.toHaveBeenCalled();
    expect(claude.listSubscriptionModels).not.toHaveBeenCalled();
    expect(claude.listApiModels).not.toHaveBeenCalled();
  });

  it("adds what Grok offers once that is known, without waiting for it", async () => {
    const check = Promise.withResolvers<object>();
    grok.readGrokOffer.mockReturnValueOnce(check.promise);
    await report();
    expect(sent()[0]).not.toHaveProperty("grok");
    expect(sent()[0]).not.toHaveProperty("grokRefused");
    check.resolve({ models: [GROK], isRefused: false });
    await vi.advanceTimersByTimeAsync(0);
    expect(sent()[1]).toEqual({
      subscription: [OPUS],
      server: [],
      grok: [GROK],
      grokRefused: false,
      speech: null,
    });
  });

  it("sees a sign-in to Grok within minutes, and repeats no news", async () => {
    grok.readGrokOffer.mockResolvedValue({ models: [], isRefused: false });
    await report();
    await vi.advanceTimersByTimeAsync(20 * MINUTE_MS);
    expect(sent()).toHaveLength(2);
    expect(sent()[1]).toMatchObject({ grok: [], grokRefused: false });
    grok.readGrokOffer.mockResolvedValue({ models: [GROK], isRefused: false });
    await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
    expect(sent().at(-1)).toMatchObject({ grok: [GROK] });
    expect(sent()).toHaveLength(3);
  });

  it("says when the Grok program was refused", async () => {
    grok.readGrokOffer.mockResolvedValue({ models: [], isRefused: true });
    await report();
    expect(sent().at(-1)).toMatchObject({ grok: [], grokRefused: true });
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

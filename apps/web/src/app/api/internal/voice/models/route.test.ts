import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { routeRequest } from "@/server/http/route-request-test-double";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const voiceSettings = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("@workspace/db", () => {
  const tx = { voiceSettings, $executeRaw: vi.fn() };
  return {
    prisma: { $transaction: (run: (db: typeof tx) => unknown) => run(tx) },
  };
});

const { PUT } = await import("./route");

const SECRET = "service-secret";
const REPORT = {
  subscription: [{ id: "claude-opus-5-5", name: "Opus 5.5" }],
  server: null,
  speech: null,
};

function put(
  init: { body: BodyInit; headers?: Record<string, string> },
  secret = SECRET,
) {
  return PUT(
    routeRequest("https://app.test/api/internal/voice/models", {
      ...init,
      method: "PUT",
      headers: { ...init.headers, authorization: `Bearer ${secret}` },
    }),
  );
}

beforeEach(() => {
  voiceSettings.findUnique.mockReset().mockResolvedValue(null);
  voiceSettings.upsert.mockReset();
  vi.stubEnv("VOICE_SERVICE_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("PUT /api/internal/voice/models", () => {
  it("keeps what the agent's sign-ins offer, and nothing else it is sent", async () => {
    const body = JSON.stringify({ ...REPORT, account: "ada@acme.test" });
    expect((await put({ body })).status).toBe(204);
    expect(voiceSettings.upsert).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        update: { agentModels: { ...REPORT, grok: null } },
      }),
    );
  });

  it("keeps the last list of a sign-in that did not answer", async () => {
    const haiku = { id: "claude-haiku-5-5", name: "Haiku 5.5" };
    voiceSettings.findUnique.mockResolvedValue({
      agentModels: { subscription: [haiku], server: [haiku] },
    });
    await put({ body: JSON.stringify({ ...REPORT, subscription: [] }) });
    expect(voiceSettings.upsert).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        update: {
          agentModels: {
            ...REPORT,
            subscription: [],
            server: [haiku],
            grok: null,
          },
        },
      }),
    );
  });

  it("keeps what it said of Grok until it says otherwise", async () => {
    const grok = [{ id: "grok-5", name: "Grok 5" }];
    voiceSettings.findUnique.mockResolvedValue({
      agentModels: {
        ...REPORT,
        grok,
        speech: "deepgram",
        grokRefused: true,
      },
    });
    await put({ body: JSON.stringify(REPORT) });
    await put({ body: JSON.stringify({ ...REPORT, grokRefused: false }) });
    for (const [index, kept] of [
      // Nothing to listen with is an answer, not a gap.
      { ...REPORT, grok, speech: null, grokRefused: true },
      { ...REPORT, grok, speech: null, grokRefused: false },
    ].entries()) {
      expect(voiceSettings.upsert).toHaveBeenNthCalledWith(
        index + 1,
        expect.objectContaining({ update: { agentModels: kept } }),
      );
    }
  });

  it("refuses anyone but the voice agent", async () => {
    const response = await put({ body: JSON.stringify(REPORT) }, "a-guess");
    expect(response.status).toBe(401);
    expect(voiceSettings.upsert).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { subscription: [{ id: "gpt", name: "GPT" }], server: null },
    { subscription: [{ id: "claude-opus-5-5", name: "" }], server: null },
  ])("answers 422 to %j", async (report) => {
    expect((await put({ body: JSON.stringify(report) })).status).toBe(422);
    expect(voiceSettings.upsert).not.toHaveBeenCalled();
  });

  it.each(oversizedBodies(64 * 1024))(
    "refuses a body above 64 KiB that %s",
    async (_case, oversized) => {
      expect((await put(oversized())).status).toBe(413);
    },
  );
});

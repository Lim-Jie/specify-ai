import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { routeRequest } from "@/server/http/route-request-test-double";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const upsert = vi.hoisted(() => vi.fn());
vi.mock("@workspace/db", () => ({ prisma: { voiceSettings: { upsert } } }));

const { PUT } = await import("./route");

const SECRET = "service-secret";
const REPORT = {
  subscription: [{ id: "claude-opus-5-5", name: "Opus 5.5" }],
  server: null,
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
  upsert.mockReset();
  vi.stubEnv("VOICE_SERVICE_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("PUT /api/internal/voice/models", () => {
  it("keeps what the agent's sign-ins offer, and nothing else it is sent", async () => {
    const body = JSON.stringify({ ...REPORT, account: "ada@acme.test" });
    expect((await put({ body })).status).toBe(204);
    expect(upsert).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ update: { agentModels: REPORT } }),
    );
  });

  it("refuses anyone but the voice agent", async () => {
    const response = await put({ body: JSON.stringify(REPORT) }, "a-guess");
    expect(response.status).toBe(401);
    expect(upsert).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { subscription: [{ id: "gpt", name: "GPT" }], server: null },
    { subscription: [{ id: "claude-opus-5-5", name: "" }], server: null },
  ])("answers 422 to %j", async (report) => {
    expect((await put({ body: JSON.stringify(report) })).status).toBe(422);
    expect(upsert).not.toHaveBeenCalled();
  });

  it.each(oversizedBodies(64 * 1024))(
    "refuses a body above 64 KiB that %s",
    async (_case, oversized) => {
      expect((await put(oversized())).status).toBe(413);
    },
  );
});

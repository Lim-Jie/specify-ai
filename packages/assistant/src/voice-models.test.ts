import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchVoiceModels } from "./voice-models.js";

const CALLER = {
  apiOrigin: "https://hub.test",
  projectId: "proj_1",
  reviewerToken: "tok_1",
};
const OFFERED = {
  status: "ready",
  models: [{ id: "claude-opus-5-5", name: "Opus 5.5" }],
  defaultModel: "claude-opus-5-5",
};

function answer(body: string, status = 200) {
  const fetchDouble = vi.fn().mockResolvedValue(new Response(body, { status }));
  vi.stubGlobal("fetch", fetchDouble);
  return fetchDouble;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchVoiceModels", () => {
  it("asks the dashboard as the Reviewer, without the address of the page", async () => {
    const fetchDouble = answer(JSON.stringify(OFFERED));
    expect(await fetchVoiceModels(CALLER)).toEqual(OFFERED);
    expect(fetchDouble).toHaveBeenCalledExactlyOnceWith(
      "https://hub.test/api/v1/voice/models",
      {
        headers: { "X-API-Key": "proj_1", "X-Reviewer-Token": "tok_1" },
        referrerPolicy: "strict-origin",
      },
    );
  });

  it("offers no choice without a connection to Claude", async () => {
    answer(JSON.stringify({ ...OFFERED, status: "not_connected" }));
    expect(await fetchVoiceModels(CALLER)).toBeNull();
  });

  it.each([
    ["with the assistant off", 403],
    ["on a dashboard older than this", 404],
  ])("offers no choice %s", async (_case, status) => {
    answer("{}", status);
    expect(await fetchVoiceModels(CALLER)).toBeNull();
  });

  it.each([
    ["fails", "{}", 500],
    ["counts too many requests", "{}", 429],
    ["answers something else", "<html>", 200],
  ])("says so when the dashboard %s", async (_case, body, status) => {
    answer(body, status);
    expect(await fetchVoiceModels(CALLER)).toMatchObject({
      status: "unavailable",
    });
  });

  it("says so when the dashboard is not reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await fetchVoiceModels(CALLER)).toMatchObject({
      status: "unavailable",
    });
  });
});

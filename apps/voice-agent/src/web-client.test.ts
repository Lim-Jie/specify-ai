import { describe, expect, it, vi } from "vitest";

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

  it("reports a refusal once and goes on with the next write", async () => {
    const { web, fetchFn, onError } = setUp(400, 204);
    web.logMessage(MESSAGE);
    web.update({ ended: { reason: "user_left" } });
    await web.flush();
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

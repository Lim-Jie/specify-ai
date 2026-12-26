import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const { sharedRateLimitsPlugin } = await import("./shared-rate-limits");

const HOUR = 3_600_000;
const NOW = new Date("2026-12-01T09:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("sharedRateLimitsPlugin", () => {
  it("keeps the counters of the app while Better Auth clears its own", async () => {
    const rows = [
      { id: "1", key: "v1:pin:project_1", count: 7, lastRequest: +NOW - HOUR },
      { id: "2", key: "stale", count: 1, lastRequest: +NOW - 25 * HOUR },
    ];
    const tables = {
      rateLimit: rows,
      user: [],
      session: [],
      account: [],
      verification: [],
    };
    const auth = betterAuth({
      baseURL: "https://app.test",
      secret: "a-secret-of-this-test-long-enough",
      database: memoryAdapter(tables),
      rateLimit: { enabled: true, storage: "database" },
      plugins: [sharedRateLimitsPlugin],
    });
    const read = () =>
      auth.handler(
        new Request("https://app.test/api/auth/get-session", {
          headers: { "x-forwarded-for": "203.0.113.9" },
        }),
      );

    await read();
    // The window of its first counter is over, which is when it clears rows.
    vi.setSystemTime(+NOW + 2 * 60_000);
    await read();

    await vi.waitFor(() => {
      const keys = tables.rateLimit.map(({ key }) => key);
      expect(keys).not.toContain("stale");
      expect(keys).toContain("v1:pin:project_1");
    });
  });
});

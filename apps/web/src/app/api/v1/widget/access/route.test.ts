import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockRateLimit,
  projectRow,
  resetWidgetApiDoubles,
  widgetApiPrisma,
  widgetRequest,
} from "../../feedback/_helpers/widget-api-test-doubles";

vi.mock("@workspace/db", async () => {
  const { widgetApiPrisma } =
    await import("../../feedback/_helpers/widget-api-test-doubles");
  return { prisma: widgetApiPrisma };
});

const { POST } = await import("./route");

const ROUTE_URL = "https://app.test/api/v1/widget/access";

function accessRequest(body: unknown = { pin: "K7M2" }, overrides = {}) {
  return widgetRequest(ROUTE_URL, {
    method: "POST",
    reviewerToken: null,
    body: typeof body === "string" ? body : JSON.stringify(body),
    ...overrides,
  });
}

beforeEach(() => {
  resetWidgetApiDoubles();
  vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/v1/widget/access", () => {
  it("gives a browser a token for a right PIN, however it is typed", async () => {
    const response = await POST(accessRequest({ pin: " k7m2 " }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      reviewerToken: expect.stringMatching(/^[0-9a-f]{48}$/),
    });
  });

  it("does not count a right PIN against the limit", async () => {
    await POST(accessRequest());

    expect(widgetApiPrisma.rateLimit.updateMany).toHaveBeenCalledWith({
      where: { key: "v1:pin:project_1", count: { gt: 0 } },
      data: { count: { decrement: 1 } },
    });
  });

  it("refuses a wrong PIN and leaves it counted", async () => {
    widgetApiPrisma.reviewer.findFirst.mockResolvedValue(null);

    const response = await POST(accessRequest());

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid PIN",
      code: "INVALID_PIN",
    });
    expect(widgetApiPrisma.rateLimit.updateMany).not.toHaveBeenCalled();
  });

  it("looks at no PIN once there were too many wrong ones", async () => {
    blockRateLimit();

    const response = await POST(accessRequest());

    expect(response.status).toBe(429);
    const body = (await response.json()) as { retryAfterSeconds: number };
    expect(body).toMatchObject({ code: "PIN_PAUSED" });
    // Blocked 30 minutes into a window of an hour.
    expect(body.retryAfterSeconds).toBeGreaterThan(1790);
    expect(body.retryAfterSeconds).toBeLessThanOrEqual(1800);
    expect(widgetApiPrisma.reviewer.findFirst).not.toHaveBeenCalled();
  });

  it.each([["{}"], ["not json"], ['{"pin":4821}']])(
    "refuses a body without a PIN: %s",
    async (body) => {
      const response = await POST(accessRequest(body));

      expect(response.status).toBe(422);
      expect(widgetApiPrisma.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it("refuses an unknown project", async () => {
    widgetApiPrisma.project.findFirst.mockResolvedValue(null);

    expect((await POST(accessRequest())).status).toBe(401);
  });

  it("refuses an origin outside the project's domain", async () => {
    const response = await POST(
      accessRequest(undefined, { origin: "https://evil.test" }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Origin not allowed",
    });
  });

  it("refuses a project that turned the widget off", async () => {
    widgetApiPrisma.project.findFirst.mockResolvedValue(
      projectRow({ widgetConfig: { enabled: false } }),
    );

    const response = await POST(accessRequest());

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "Widget disabled",
    });
  });
});

describe("the size of POST /api/v1/widget/access", () => {
  it.each(oversizedBodies(64 * 1024))(
    "refuses a body above 64 KiB that %s",
    async (_case, oversized) => {
      const response = await POST(accessRequest("", oversized()));

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
      });
      expect(widgetApiPrisma.$queryRaw).not.toHaveBeenCalled();
    },
  );
});

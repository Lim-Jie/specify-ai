import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { routeRequest } from "@/server/http/route-request-test-double";
import { describe, expect, it, vi } from "vitest";

const handler = vi.fn(async (request: Request) =>
  Response.json({
    path: new URL(request.url).pathname,
    signature: request.headers.get("stripe-signature"),
    body: await request.text(),
  }),
);
vi.mock("@/server/auth", () => ({ auth: { handler } }));

const { GET, POST } = await import("./route");

const ROUTE_URL = "https://app.test/api/auth/stripe/webhook";

describe("/api/auth/[...all]", () => {
  // A signature covers the bytes, so they have to arrive as they were sent.
  it("hands a signed event over untouched", async () => {
    const body = `{ "object" : "event", "note": "café ${"x".repeat(500_000)}" }`;

    const response = await POST(
      routeRequest(ROUTE_URL, {
        method: "POST",
        headers: { "stripe-signature": "t=1,v1=abc" },
        body,
      }),
    );

    await expect(response.json()).resolves.toEqual({
      path: "/api/auth/stripe/webhook",
      signature: "t=1,v1=abc",
      body,
    });
  });

  it("hands a read over", async () => {
    const response = await GET(
      routeRequest("https://app.test/api/auth/get-session"),
    );

    await expect(response.json()).resolves.toMatchObject({
      path: "/api/auth/get-session",
    });
  });

  it.each(oversizedBodies(1024 * 1024))(
    "refuses a body above 1 MiB that %s",
    async (_case, oversized) => {
      handler.mockClear();
      const init = { method: "POST", ...oversized() };

      const response = await POST(routeRequest(ROUTE_URL, init));

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        code: "PAYLOAD_TOO_LARGE",
        message: "The request is too large.",
      });
      expect(handler).not.toHaveBeenCalled();
    },
  );
});

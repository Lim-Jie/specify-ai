import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { routeRequest } from "@/server/http/route-request-test-double";
import { beforeEach, describe, expect, it, vi } from "vitest";

const received = vi.fn();
const answer = vi.fn(async (request: Request) => {
  received(await request.text());
  return Response.json({ ok: true });
});

// The functions are not under test: only what reaches the library is.
vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("inngest/next", () => ({
  serve: () => ({ GET: answer, POST: answer, PUT: answer }),
}));

const { GET, POST, PUT } = await import("./route");

const ROUTE_URL = "https://app.test/api/inngest?fnId=app-fn&stepId=step";
const MiB = 1024 * 1024;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("/api/inngest", () => {
  it("hands over the largest request Inngest sends", async () => {
    const body = JSON.stringify({ event: "x".repeat(4 * MiB) });

    const response = await POST(
      routeRequest(ROUTE_URL, { method: "POST", body }),
      undefined,
    );

    expect(response.status).toBe(200);
    expect(received).toHaveBeenCalledWith(body);
  });

  it("hands over a read", async () => {
    expect((await GET(routeRequest(ROUTE_URL), undefined)).status).toBe(200);
  });

  it.each(oversizedBodies(8 * MiB))(
    "refuses a body above 8 MiB that %s",
    async (_case, oversized) => {
      for (const [method, handler] of [
        ["POST", POST],
        ["PUT", PUT],
      ] as const) {
        const init = { method, ...oversized(), duplex: "half" };

        const response = await handler(
          routeRequest(ROUTE_URL, init),
          undefined,
        );

        expect(response.status).toBe(413);
      }
      expect(answer).not.toHaveBeenCalled();
    },
  );
});

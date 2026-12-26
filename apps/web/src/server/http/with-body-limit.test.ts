import type { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { oversizedBodies } from "./oversized-body-test-doubles";
import { routeRequest } from "./route-request-test-double";
import { withBodyLimit } from "./with-body-limit";

const MAX_BYTES = 100_000;
const URL_WITH_QUERY = "https://app.test/api/auth/callback?state=1";

const seen = vi.fn();
const echo = async (request: NextRequest) => {
  seen();
  return Response.json({
    method: request.method,
    url: request.url,
    signature: request.headers.get("x-signature"),
    body: await request.text(),
  });
};

describe("withBodyLimit", () => {
  it("hands over the request as it came, over the bytes it read", async () => {
    const response = await withBodyLimit(
      echo,
      MAX_BYTES,
    )(
      routeRequest(URL_WITH_QUERY, {
        method: "PUT",
        headers: { "x-signature": "abc" },
        body: '{"a":1}',
      }),
    );

    await expect(response.json()).resolves.toEqual({
      method: "PUT",
      url: URL_WITH_QUERY,
      signature: "abc",
      body: '{"a":1}',
    });
  });

  it("hands over a request without a body", async () => {
    const response = await withBodyLimit(
      echo,
      MAX_BYTES,
    )(routeRequest(URL_WITH_QUERY));

    await expect(response.json()).resolves.toMatchObject({
      method: "GET",
      body: "",
    });
  });

  it.each(oversizedBodies(MAX_BYTES))(
    "refuses a body above the limit that %s",
    async (_case, oversized) => {
      seen.mockClear();
      const init = { method: "POST", ...oversized() };

      const response = await withBodyLimit(
        echo,
        MAX_BYTES,
      )(routeRequest(URL_WITH_QUERY, init));

      expect(response.status).toBe(413);
      await expect(response.json()).resolves.toEqual({
        error: "The request is too large.",
      });
      expect(seen).not.toHaveBeenCalled();
    },
  );

  it("holds a form that carries no file to 64 KiB, whatever the limit", async () => {
    const response = await withBodyLimit(
      echo,
      MAX_BYTES,
    )(
      routeRequest(URL_WITH_QUERY, {
        method: "POST",
        body: new URLSearchParams({ text: "x".repeat(64 * 1024) }),
      }),
    );

    expect(response.status).toBe(413);
  });

  it("answers 400 to an upload that stops halfway", async () => {
    seen.mockClear();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(10));
        controller.error(new Error("The client went away."));
      },
    });

    const response = await withBodyLimit(
      echo,
      MAX_BYTES,
    )(routeRequest(URL_WITH_QUERY, { method: "POST", body }));

    expect(response.status).toBe(400);
    expect(seen).not.toHaveBeenCalled();
  });
});

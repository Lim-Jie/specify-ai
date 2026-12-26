import { oversizedBodies } from "@/server/http/oversized-body-test-doubles";
import { routeRequest } from "@/server/http/route-request-test-double";
import {
  createTRPCUntypedClient,
  httpBatchLink,
  TRPCClientError,
} from "@trpc/client";
import superjson from "superjson";
import { beforeEach, describe, expect, it, vi } from "vitest";

const save = vi.fn((text: string) => text.length);

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/trpc/context", () => ({
  createContext: () => ({ session: null, headers: new Headers() }),
}));
vi.mock("@/server/trpc/routers/_app", async () => {
  const { publicProcedure, router } = await import("@/server/trpc/trpc");
  const { z } = await import("zod");
  return {
    appRouter: router({
      save: publicProcedure
        .input(z.object({ text: z.string() }))
        .mutation(({ input }) => save(input.text)),
      read: publicProcedure.query(() => "read"),
    }),
  };
});

const { GET, POST } = await import("./route");

const ENDPOINT = "https://app.test/api/trpc";

// The client of the dashboard, over the route instead of the network.
const client = createTRPCUntypedClient({
  links: [
    httpBatchLink({
      url: ENDPOINT,
      transformer: superjson,
      fetch: (url, init) => {
        const request = routeRequest(url as string, init as RequestInit);
        return request.method === "GET" ? GET(request) : POST(request);
      },
    }),
  ],
});

beforeEach(() => {
  save.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("/api/trpc", () => {
  it("answers a query and a mutation just below 128 KiB", async () => {
    await expect(client.query("read")).resolves.toBe("read");
    await expect(
      client.mutation("save", { text: "x".repeat(130_000) }),
    ).resolves.toBe(130_000);
  });

  it("gives every call of a batch above 128 KiB an error the client can read", async () => {
    const calls = await Promise.allSettled([
      client.mutation("save", { text: "x".repeat(70_000) }),
      client.mutation("save", { text: "x".repeat(70_000) }),
    ]);

    for (const call of calls) {
      expect(call).toMatchObject({
        status: "rejected",
        reason: {
          message: "The request is too large.",
          data: { code: "PAYLOAD_TOO_LARGE", httpStatus: 413 },
        },
      });
    }
    expect(calls[0]).toHaveProperty("reason", expect.any(TRPCClientError));
    expect(save).not.toHaveBeenCalled();
  });

  it.each(oversizedBodies(128 * 1024))(
    "answers 413 to a body above 128 KiB that %s",
    async (_case, oversized) => {
      const { body, headers } = oversized();
      const init = {
        method: "POST",
        body,
        headers: { ...headers, "content-type": "application/json" },
        duplex: "half",
      };

      const response = await POST(routeRequest(`${ENDPOINT}/save`, init));

      expect(response.status).toBe(413);
      expect(save).not.toHaveBeenCalled();
    },
  );
});

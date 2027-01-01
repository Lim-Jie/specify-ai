import { routeRequest } from "@/server/http/route-request-test-double";
import { Inngest } from "inngest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createInngestHandlers } from "./create-inngest-handlers";

const registered = vi.fn();

// Stands in for the Inngest server, which the app registers its address with.
const inngestServer: typeof fetch = async (input, init) => {
  const { url } = z
    .object({ url: z.string() })
    .parse(await new Request(input, init).json());
  registered(url);
  return Response.json({ ok: true });
};

const createHandlers = () =>
  createInngestHandlers({
    client: new Inngest({
      id: "app",
      isDev: process.env.NODE_ENV !== "production",
      signingKey: "signkey-test-0123456789abcdef",
      fetch: inngestServer,
    }),
    functions: [],
  });

const register = (search = "") =>
  createHandlers().PUT(
    routeRequest(`http://localhost:3000/api/inngest${search}`, {
      method: "PUT",
      headers: { host: "elsewhere.test" },
    }),
    undefined,
  );

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("INNGEST_SERVE_ORIGIN", undefined);
  vi.stubEnv("BASE_URL", "https://specify.test");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("the address jobs are registered at", () => {
  it("is the public one, whatever host the request names", async () => {
    await register();
    expect(registered).toHaveBeenCalledWith("https://specify.test/api/inngest");
  });

  it("is INNGEST_SERVE_ORIGIN when that is set", async () => {
    vi.stubEnv("INNGEST_SERVE_ORIGIN", "http://app:3000");
    await register();
    expect(registered).toHaveBeenCalledWith("http://app:3000/api/inngest");
  });

  it("keeps nothing of the request's query but the deployment", async () => {
    await register("?probe=trust&deployId=dpl_1");
    expect(registered).toHaveBeenCalledWith(
      "https://specify.test/api/inngest?deployId=dpl_1",
    );
  });

  it("follows the host in development, where the port varies", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await register();
    expect(registered).toHaveBeenCalledWith(
      "http://elsewhere.test/api/inngest",
    );
  });
});

describe("a request without a valid signature", () => {
  it.each([
    ["a body", "{}", 401],
    ["no body", undefined, 500],
  ])(
    "with %s learns nothing of the server's files",
    async (_case, body, status) => {
      const response = await createHandlers().POST(
        routeRequest("http://localhost:3000/api/inngest?fnId=app-job", {
          method: "POST",
          body,
        }),
        undefined,
      );

      expect(response.status).toBe(status);
      const answer = await response.text();
      expect(answer).not.toContain("stack");
      expect(answer).not.toContain("node_modules");
    },
  );
});

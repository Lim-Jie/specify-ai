import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const MINUTE_MS = 60_000;

const db = {
  linearInstallation: {
    findUnique: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  $queryRaw: vi.fn(),
  $transaction: (run: (tx: unknown) => unknown) => run(db),
};

vi.mock("@workspace/db", () => ({ prisma: db }));
vi.mock("@/server/inngest", () => ({
  inngest: { createFunction: (_config: unknown, handler: unknown) => handler },
}));

const { encryptToken } = await import("./token-crypto");
const { handleLinearOAuthRevoked } =
  await import("./handle-linear-oauth-revoked.inngest");

const run = () =>
  (handleLinearOAuthRevoked as unknown as (context: object) => unknown)({
    event: { data: { installationId: "installation_1" } },
  });

/** Linear, with the tokens it takes and whether it renews an expired one. */
const linear = { accepts: new Set<string>(), renews: false, isDown: false };

function answer(input: string | URL | Request, init?: RequestInit) {
  const request = new Request(input, init);
  if (linear.isDown) return new Response("unavailable", { status: 503 });
  if (request.url.endsWith("/oauth/token")) {
    return linear.renews
      ? Response.json({ access_token: "renewed", expires_in: 86_400 })
      : Response.json({ error: "invalid_grant" }, { status: 400 });
  }
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  if (linear.accepts.has(token ?? "")) {
    return Response.json({ data: { viewer: { id: "app", name: "Specify" } } });
  }
  return Response.json(
    {
      errors: [
        {
          message: "Authentication required, not authenticated",
          extensions: { type: "authentication error" },
        },
      ],
    },
    { status: 401 },
  );
}

function seed(change: object = {}) {
  const installation = {
    id: "installation_1",
    organizationId: "org_1",
    connectedWith: "oauth",
    accessToken: encryptToken("stored"),
    refreshToken: encryptToken("refresh"),
    tokenExpiresAt: new Date(Date.now() + 60 * MINUTE_MS),
    ...change,
  };
  db.linearInstallation.findUnique.mockResolvedValue(installation);
  db.$queryRaw.mockResolvedValue([installation]);
  // Like the database: the guard no longer matches once the token was replaced.
  db.linearInstallation.deleteMany.mockImplementation(() =>
    Promise.resolve({
      count: db.linearInstallation.update.mock.calls.some(
        ([{ data }]) => "accessToken" in data,
      )
        ? 0
        : 1,
    }),
  );
  return installation;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("LINEAR_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("LINEAR_CLIENT_ID", "client");
  vi.stubEnv("LINEAR_CLIENT_SECRET", "secret");
  vi.stubGlobal("fetch", (...request: Parameters<typeof answer>) =>
    Promise.resolve(answer(...request)),
  );
  Object.assign(linear, { accepts: new Set(), renews: false, isDown: false });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("handleLinearOAuthRevoked", () => {
  it("removes a connection whose token Linear refuses", async () => {
    const { accessToken } = seed();

    await expect(run()).resolves.toEqual({
      deletedInstallation: "installation_1",
    });
    expect(db.linearInstallation.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: "installation_1", connectedWith: "oauth", accessToken },
    });
  });

  it("keeps a connection made again before the notice arrived", async () => {
    seed();
    linear.accepts.add("stored");

    await expect(run()).resolves.toEqual({ skipped: "still_authorized" });
    expect(db.linearInstallation.deleteMany).not.toHaveBeenCalled();
  });

  it("keeps a connection whose expired token can be renewed", async () => {
    seed({ tokenExpiresAt: new Date(Date.now() - MINUTE_MS) });
    linear.renews = true;

    await expect(run()).resolves.toEqual({ skipped: "connected_again" });
  });

  it("removes nothing while Linear is down", async () => {
    seed();
    linear.isDown = true;

    await expect(run()).rejects.toThrow();
    expect(db.linearInstallation.deleteMany).not.toHaveBeenCalled();
  });

  it("leaves an API key alone", async () => {
    seed({ connectedWith: "api_key" });

    await expect(run()).resolves.toEqual({ skipped: "no_oauth_installation" });
    expect(db.linearInstallation.deleteMany).not.toHaveBeenCalled();
  });
});

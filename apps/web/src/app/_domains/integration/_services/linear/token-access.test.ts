/**
 * Drives Linear token access with `fetch` and the database client mocked. The
 * transaction double behaves like Postgres where it matters here: a write made
 * inside a transaction is kept only when the transaction resolves, and dropped
 * when it throws.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Read at module load by the Linear cipher and per call by the token endpoint,
// so they are stubbed before `token-access` is imported below.
vi.stubEnv("LINEAR_TOKEN_ENCRYPTION_KEY", "c".repeat(64));
vi.stubEnv("LINEAR_CLIENT_ID", "linear-client-id");
vi.stubEnv("LINEAR_CLIENT_SECRET", "linear-client-secret");

type UpdateArgs = { where: { id: string }; data: Record<string, unknown> };

// Called once per committed write.
const committedUpdate = vi.fn<(args: UpdateArgs) => Promise<void>>();
const installationFindUnique = vi.fn();
const queryRaw = vi.fn();

type TransactionClient = {
  linearInstallation: { update: (args: UpdateArgs) => Promise<void> };
  $queryRaw: typeof queryRaw;
};

async function runTransaction<T>(
  run: (tx: TransactionClient) => Promise<T>,
): Promise<T> {
  const pending: UpdateArgs[] = [];
  const result = await run({
    linearInstallation: {
      update: async (args) => {
        pending.push(args);
      },
    },
    $queryRaw: queryRaw,
  });
  for (const args of pending) await committedUpdate(args);
  return result;
}

const prismaDouble = {
  linearInstallation: { findUnique: installationFindUnique },
  $transaction: runTransaction,
};

vi.mock("@workspace/db", () => ({ prisma: prismaDouble }));

const { decryptToken, encryptToken } = await import("./token-crypto");
const { LinearNotConnectedError, LinearReauthRequiredError } =
  await import("./linear-errors");
const { LinearRequestError } = await import("./linear-request-error");
const { getValidLinearAccessToken } = await import("./token-access");

const ORGANIZATION_ID = "organization_1";
const INSTALLATION_ID = "linear_installation_1";
const ACCESS_TOKEN = "access-token-in-store";
const REFRESH_TOKEN = "refresh-token-in-store";

const FRESH = new Date(Date.now() + 10 * 60_000);
const EXPIRED = new Date(Date.now() - 60_000);

/** The row `findUnique` reads on the fast path, and the one the lock returns. */
function seedInstallation(
  tokenExpiresAt: Date | null,
  refreshToken: string | null = REFRESH_TOKEN,
) {
  installationFindUnique.mockResolvedValue({
    accessToken: encryptToken(ACCESS_TOKEN),
    tokenExpiresAt,
  });
  queryRaw.mockResolvedValue([
    {
      id: INSTALLATION_ID,
      accessToken: encryptToken(ACCESS_TOKEN),
      refreshToken: refreshToken ? encryptToken(refreshToken) : null,
      tokenExpiresAt,
    },
  ]);
}

function linearAnswers(status: number, body = "") {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      text: async () => body,
      json: async (): Promise<unknown> => JSON.parse(body),
    }),
  );
}

const ROTATED_TOKENS = JSON.stringify({
  access_token: "next-access-token",
  refresh_token: "next-refresh-token",
  token_type: "Bearer",
  expires_in: 86399,
  scope: "read write",
});

/** The `data` of the one committed update. */
function committedData(): Record<string, unknown> {
  expect(committedUpdate).toHaveBeenCalledTimes(1);
  const [[args]] = committedUpdate.mock.calls as [[UpdateArgs]];
  return args.data;
}

describe("getValidLinearAccessToken", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    linearAnswers(500, "unused");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("hands out the stored token without renewing or locking while it is fresh", async () => {
    seedInstallation(FRESH);

    await expect(getValidLinearAccessToken(ORGANIZATION_ID)).resolves.toBe(
      ACCESS_TOKEN,
    );
    expect(queryRaw).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("hands out a token Linear issued without an expiry as it is", async () => {
    seedInstallation(null);

    await expect(getValidLinearAccessToken(ORGANIZATION_ID)).resolves.toBe(
      ACCESS_TOKEN,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reports an Organization with no Installation as not connected", async () => {
    installationFindUnique.mockResolvedValue(null);

    await expect(
      getValidLinearAccessToken(ORGANIZATION_ID),
    ).rejects.toBeInstanceOf(LinearNotConnectedError);
  });

  it("renews an expired token with the stored refresh token and stores the rotated pair", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    seedInstallation(new Date("2025-12-31T23:00:00.000Z"));
    linearAnswers(200, ROTATED_TOKENS);

    await expect(getValidLinearAccessToken(ORGANIZATION_ID)).resolves.toBe(
      "next-access-token",
    );

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.linear.app/oauth/token");
    const body = new URLSearchParams(init.body as string);
    expect(body.get("grant_type")).toBe("refresh_token");
    expect(body.get("refresh_token")).toBe(REFRESH_TOKEN);

    const data = committedData();
    expect(decryptToken(data.accessToken as string)).toBe("next-access-token");
    expect(decryptToken(data.refreshToken as string)).toBe(
      "next-refresh-token",
    );
    expect(data).toMatchObject({
      tokenScope: "read write",
      tokenExpiresAt: new Date("2026-01-01T23:59:59.000Z"),
      healthState: "connected",
    });
  });

  it("returns the token the winner of the lock race just wrote, without a second renewal", async () => {
    installationFindUnique.mockResolvedValue({
      accessToken: encryptToken(ACCESS_TOKEN),
      tokenExpiresAt: EXPIRED,
    });
    queryRaw.mockResolvedValue([
      {
        id: INSTALLATION_ID,
        accessToken: encryptToken("token-written-by-the-winner"),
        refreshToken: encryptToken(REFRESH_TOKEN),
        tokenExpiresAt: FRESH,
      },
    ]);

    await expect(getValidLinearAccessToken(ORGANIZATION_ID)).resolves.toBe(
      "token-written-by-the-winner",
    );
    expect(fetch).not.toHaveBeenCalled();
    expect(committedUpdate).not.toHaveBeenCalled();
  });

  it("produces a single renewal for two concurrent callers", async () => {
    // A real row lock: the second transaction reads the row only after the
    // first has committed, and sees what it wrote.
    let row = {
      id: INSTALLATION_ID,
      accessToken: encryptToken(ACCESS_TOKEN),
      refreshToken: encryptToken(REFRESH_TOKEN) as string | null,
      tokenExpiresAt: EXPIRED as Date | null,
    };
    installationFindUnique.mockResolvedValue({
      accessToken: row.accessToken,
      tokenExpiresAt: EXPIRED,
    });
    queryRaw.mockImplementation(async () => [row]);
    committedUpdate.mockImplementation(async ({ data }) => {
      row = { ...row, ...data };
    });
    let lock = Promise.resolve();
    prismaDouble.$transaction = (run) => {
      const result = lock.then(() => runTransaction(run));
      lock = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    };
    linearAnswers(200, ROTATED_TOKENS);

    try {
      await expect(
        Promise.all([
          getValidLinearAccessToken(ORGANIZATION_ID),
          getValidLinearAccessToken(ORGANIZATION_ID),
        ]),
      ).resolves.toEqual(["next-access-token", "next-access-token"]);
    } finally {
      prismaDouble.$transaction = runTransaction;
    }

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([400, 401])(
    "keeps the reconnect flag when Linear refuses the grant with %i",
    async (status) => {
      seedInstallation(EXPIRED);
      linearAnswers(status, JSON.stringify({ error: "invalid_grant" }));

      await expect(
        getValidLinearAccessToken(ORGANIZATION_ID),
      ).rejects.toBeInstanceOf(LinearReauthRequiredError);
      expect(committedData()).toEqual({ healthState: "reconnect_required" });
    },
  );

  it("keeps the reconnect flag when an expired token has no refresh token to renew it", async () => {
    seedInstallation(EXPIRED, null);

    await expect(
      getValidLinearAccessToken(ORGANIZATION_ID),
    ).rejects.toBeInstanceOf(LinearReauthRequiredError);
    expect(fetch).not.toHaveBeenCalled();
    expect(committedData()).toEqual({ healthState: "reconnect_required" });
  });

  it.each([429, 503])(
    "keeps the Installation connected when Linear answers %i",
    async (status) => {
      seedInstallation(EXPIRED);
      linearAnswers(status, "try again later");

      const failure = await getValidLinearAccessToken(ORGANIZATION_ID).catch(
        (error: unknown) => error,
      );

      expect(failure).toBeInstanceOf(LinearRequestError);
      expect(failure).not.toBeInstanceOf(LinearReauthRequiredError);
      expect(committedUpdate).not.toHaveBeenCalled();
    },
  );

  it("keeps the Installation connected when the renewal cannot reach Linear", async () => {
    seedInstallation(EXPIRED);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );

    const failure = await getValidLinearAccessToken(ORGANIZATION_ID).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(TypeError);
    expect(committedUpdate).not.toHaveBeenCalled();
  });
});

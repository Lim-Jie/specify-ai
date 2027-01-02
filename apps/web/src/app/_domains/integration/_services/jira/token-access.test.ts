/**
 * Drives the public interface of Jira token access with `fetch` and the
 * database client mocked. The branch under test is the one that decides
 * whether a failed refresh means "the User revoked us" (flip the Installation
 * to Reconnect required and notify once) or "Atlassian is having a bad day"
 * (leave the Installation alone and let the caller retry).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeJiraBasicAuthorization,
  jiraSiteTestDouble,
} from "../../_helpers/jira/jira-site-test-double";

// Read at module load by the Jira cipher and per call by the token endpoint, so
// they are stubbed before `token-access` is imported below.
vi.stubEnv("JIRA_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
vi.stubEnv("JIRA_CLIENT_ID", "jira-client-id");
vi.stubEnv("JIRA_CLIENT_SECRET", "jira-client-secret");

const installationUpdate = vi.fn();
const installationUpdateMany = vi.fn();
const installationFindUnique = vi.fn();
const queryRaw = vi.fn();

type PrismaDouble = {
  jiraInstallation: {
    findUnique: typeof installationFindUnique;
    update: typeof installationUpdate;
    updateMany: typeof installationUpdateMany;
  };
  $queryRaw: typeof queryRaw;
  $transaction: <T>(run: (tx: PrismaDouble) => Promise<T>) => Promise<T>;
};

const prismaDouble: PrismaDouble = {
  jiraInstallation: {
    findUnique: installationFindUnique,
    update: installationUpdate,
    updateMany: installationUpdateMany,
  },
  $queryRaw: queryRaw,
  // Like Postgres: a write made inside the transaction is kept only when the
  // transaction resolves, and dropped when it throws.
  $transaction: async (run) => {
    const pending: unknown[] = [];
    const result = await run({
      ...prismaDouble,
      jiraInstallation: {
        ...prismaDouble.jiraInstallation,
        update: vi.fn(async (args: unknown) => {
          pending.push(args);
        }),
      },
    });
    for (const args of pending) await installationUpdate(args);
    return result;
  },
};

const inngestSend = vi.fn();

vi.mock("@workspace/db", () => ({ prisma: prismaDouble }));
vi.mock("@/server/inngest", () => ({ inngest: { send: inngestSend } }));

const { encryptToken } = await import("./token-crypto");
const { JiraNotConnectedError, JiraReauthRequiredError } =
  await import("./jira-errors");
const { getJiraAuthorization, getValidJiraAccessToken } =
  await import("./token-access");

const ORGANIZATION_ID = "organization_1";
const INSTALLATION_ID = "jira_installation_1";
const ACCESS_TOKEN = "access-token-in-store";
const REFRESH_TOKEN = "refresh-token-in-store";

const FRESH = new Date(Date.now() + 10 * 60_000);
const EXPIRED = new Date(Date.now() - 60_000);

/** The row `findUnique` reads on the fast path, and the one the lock returns. */
function seedInstallation(tokenExpiresAt: Date, refreshToken = REFRESH_TOKEN) {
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

function atlassianAnswers(status: number, body = "") {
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

describe("getValidJiraAccessToken", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    atlassianAnswers(500, "unused");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hands out the stored token without refreshing while it is fresh", async () => {
    seedInstallation(FRESH);

    await expect(getValidJiraAccessToken(ORGANIZATION_ID)).resolves.toBe(
      ACCESS_TOKEN,
    );
    expect(queryRaw).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reports an organization with no installation as not connected", async () => {
    installationFindUnique.mockResolvedValue(null);

    await expect(
      getValidJiraAccessToken(ORGANIZATION_ID),
    ).rejects.toBeInstanceOf(JiraNotConnectedError);
    expect(inngestSend).not.toHaveBeenCalled();
  });

  it("stores the rotated token when Atlassian refreshes it", async () => {
    seedInstallation(EXPIRED);
    atlassianAnswers(
      200,
      JSON.stringify({
        access_token: "next-access-token",
        refresh_token: "next-refresh-token",
        token_type: "Bearer",
        expires_in: 3600,
        scope: "read:jira-work",
      }),
    );

    await expect(getValidJiraAccessToken(ORGANIZATION_ID)).resolves.toBe(
      "next-access-token",
    );
    expect(installationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: INSTALLATION_ID },
        data: expect.objectContaining({
          healthState: "connected",
          reconnectNotifiedAt: null,
        }),
      }),
    );
    expect(inngestSend).not.toHaveBeenCalled();
  });

  it("asks for a reconnect and notifies once when Atlassian refuses the grant", async () => {
    seedInstallation(EXPIRED);
    atlassianAnswers(400, JSON.stringify({ error: "invalid_grant" }));

    await expect(
      getValidJiraAccessToken(ORGANIZATION_ID),
    ).rejects.toBeInstanceOf(JiraReauthRequiredError);
    expect(installationUpdate).toHaveBeenCalledWith({
      where: { id: INSTALLATION_ID },
      data: { healthState: "reconnect_required" },
    });
    expect(inngestSend).toHaveBeenCalledWith({
      name: "jira/oauth.revoked",
      data: { installationId: INSTALLATION_ID },
    });
  });

  it.each([408, 429])(
    "keeps the installation connected when Atlassian answers a renewal with a %i",
    async (status) => {
      seedInstallation(EXPIRED);
      atlassianAnswers(status, "Try again later");

      await expect(getValidJiraAccessToken(ORGANIZATION_ID)).rejects.toThrow(
        String(status),
      );
      expect(installationUpdate).not.toHaveBeenCalled();
      expect(inngestSend).not.toHaveBeenCalled();
    },
  );

  it("keeps the installation connected when Atlassian is failing", async () => {
    seedInstallation(EXPIRED);
    atlassianAnswers(503, "service unavailable");

    const failure = await getValidJiraAccessToken(ORGANIZATION_ID).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(JiraReauthRequiredError);
    expect(installationUpdate).not.toHaveBeenCalled();
    expect(inngestSend).not.toHaveBeenCalled();
  });

  it("keeps the installation connected when the refresh call cannot reach Atlassian", async () => {
    seedInstallation(EXPIRED);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );

    const failure = await getValidJiraAccessToken(ORGANIZATION_ID).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(TypeError);
    expect(installationUpdate).not.toHaveBeenCalled();
    expect(inngestSend).not.toHaveBeenCalled();
  });

  it("asks for a reconnect when the installation has no refresh token left", async () => {
    seedInstallation(EXPIRED, "");

    await expect(
      getValidJiraAccessToken(ORGANIZATION_ID),
    ).rejects.toBeInstanceOf(JiraReauthRequiredError);
    expect(installationUpdate).toHaveBeenCalledWith({
      where: { id: INSTALLATION_ID },
      data: { healthState: "reconnect_required" },
    });
    expect(inngestSend).toHaveBeenCalledTimes(1);
  });

  it("returns the token the winner of the lock race just wrote", async () => {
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

    await expect(getValidJiraAccessToken(ORGANIZATION_ID)).resolves.toBe(
      "token-written-by-the-winner",
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("getJiraAuthorization", () => {
  const authorization = fakeJiraBasicAuthorization("bot@acme.com", "api-token");
  let site: ReturnType<typeof jiraSiteTestDouble>;

  function seedApiToken(healthState = "connected") {
    installationFindUnique.mockResolvedValue({
      id: INSTALLATION_ID,
      cloudId: site.cloudId,
      connectionMethod: "api_token",
      accountEmail: "bot@acme.com",
      accessToken: encryptToken("api-token"),
      healthState,
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    site = jiraSiteTestDouble();
    site.accept(authorization);
    vi.stubGlobal("fetch", site.fetch);
    installationUpdateMany.mockResolvedValue({ count: 1 });
    seedApiToken();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hands out a Bearer header for an OAuth connection", async () => {
    seedInstallation(FRESH);

    await expect(getJiraAuthorization(ORGANIZATION_ID)).resolves.toBe(
      `Bearer ${ACCESS_TOKEN}`,
    );
  });

  it("hands out a Basic header once Atlassian accepts the API token", async () => {
    await expect(getJiraAuthorization(ORGANIZATION_ID)).resolves.toBe(
      authorization,
    );
    expect(site.requests).toHaveLength(1);
  });

  it("never renews an API token", async () => {
    await expect(getValidJiraAccessToken(ORGANIZATION_ID)).rejects.toThrow(
      "Jira is connected with an API token",
    );
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it("asks for a reconnect and notifies when the API token is dead", async () => {
    site.refuse(authorization);

    await expect(getJiraAuthorization(ORGANIZATION_ID)).rejects.toBeInstanceOf(
      JiraReauthRequiredError,
    );
    expect(installationUpdateMany).toHaveBeenCalledWith({
      where: { id: INSTALLATION_ID, accessToken: expect.any(String) },
      data: { healthState: "reconnect_required" },
    });
    expect(inngestSend).toHaveBeenCalledTimes(1);
  });

  it("leaves a token pasted in the meantime alone", async () => {
    site.refuse(authorization);
    installationUpdateMany.mockResolvedValue({ count: 0 });

    const failure = await getJiraAuthorization(ORGANIZATION_ID).catch(
      (error: unknown) => error,
    );

    expect(failure).not.toBeInstanceOf(JiraReauthRequiredError);
    expect(inngestSend).not.toHaveBeenCalled();
  });

  it("asks Atlassian nothing about a token it already refused", async () => {
    seedApiToken("reconnect_required");

    await expect(getJiraAuthorization(ORGANIZATION_ID)).rejects.toBeInstanceOf(
      JiraReauthRequiredError,
    );
    expect(site.requests).toHaveLength(0);
    expect(inngestSend).not.toHaveBeenCalled();
  });

  it("keeps the connection through an outage", async () => {
    site.breakDown(503);

    await expect(getJiraAuthorization(ORGANIZATION_ID)).rejects.toMatchObject({
      status: 503,
    });
    expect(installationUpdateMany).not.toHaveBeenCalled();
  });
});

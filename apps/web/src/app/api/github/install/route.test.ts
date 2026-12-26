import { verificationTestDouble } from "@/app/_domains/integration/_helpers/github/verification-test-double";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const BASE_URL = "https://app.test";

const {
  verification,
  installPrisma,
  getSession,
  getFullOrganization,
  appRequest,
} = vi.hoisted(() => ({
  verification: { current: null as unknown },
  installPrisma: {
    member: { findFirst: vi.fn() },
    gitHubApp: { findUnique: vi.fn() },
    get verification() {
      return verification.current;
    },
  },
  getSession: vi.fn(),
  getFullOrganization: vi.fn(),
  appRequest: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: installPrisma }));
vi.mock("@/server/auth", () => ({
  auth: { api: { getSession, getFullOrganization } },
}));
vi.mock("@/app/_domains/integration/_services/github/github-app", () => ({
  getAppOctokit: () => ({ request: appRequest }),
}));

const { GET } = await import("./route");

const store = verificationTestDouble();
verification.current = store.table;

async function pressConnect(query = "") {
  const response = await GET(
    new NextRequest(`${BASE_URL}/api/github/install${query}`),
  );
  return new URL(response.headers.get("location") ?? "");
}

async function offerAccount({
  installationId,
  key,
  expiresAt = new Date(Date.now() + 60_000),
}: {
  installationId: number;
  key: string;
  expiresAt?: Date;
}) {
  const account = { login: "acme", type: "Organization", avatarUrl: null };
  await store.table.create({
    data: {
      id: "choices_1",
      identifier: "github-choices:user_1:org_1",
      value: JSON.stringify([{ ...account, installationId, key }]),
      expiresAt,
    },
  });
}

function readStateContent() {
  return store.rows().find(({ id }) => id !== "choices_1")?.value;
}

beforeEach(() => {
  vi.clearAllMocks();
  store.clear();
  vi.stubEnv("BETTER_AUTH_URL", BASE_URL);
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("GITHUB_APP_ID", "7");
  vi.stubEnv("GITHUB_PRIVATE_KEY", "key");
  vi.stubEnv("GITHUB_CLIENT_ID", "Iv1.client");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
  vi.stubEnv("GITHUB_WEBHOOK_SECRET", "");
  getSession.mockResolvedValue({ user: { id: "user_1" } });
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  installPrisma.member.findFirst.mockResolvedValue({ id: "member_1" });
  installPrisma.gitHubApp.findUnique.mockResolvedValue(null);
  appRequest.mockResolvedValue({ data: { slug: "specify-test" } });
});

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/github/install", () => {
  it("leads to the authorization with a fresh state", async () => {
    const url = await pressConnect();

    expect(`${url.origin}${url.pathname}`).toBe(
      "https://github.com/login/oauth/authorize",
    );
    expect(url.searchParams.get("client_id")).toBe("Iv1.client");
    expect(url.searchParams.get("redirect_uri")).toBe(
      `${BASE_URL}/api/github/setup`,
    );
    expect(url.searchParams.get("state")).toMatch(/^[\da-f]{64}$/);
    expect(store.rows()).toHaveLength(1);
  });

  it("remembers the account the person picked", async () => {
    await offerAccount({ installationId: 42, key: "key_1" });

    await pressConnect("?choice=key_1");

    expect(readStateContent()).toBe('{"installationId":42}');
  });

  it("takes no account from a link that was not on the card", async () => {
    await offerAccount({ installationId: 42, key: "key_1" });

    await pressConnect("?installation_id=42&choice=42");

    expect(readStateContent()).toBe("{}");
  });

  it("takes no account from a choice that is too old", async () => {
    await offerAccount({
      installationId: 42,
      key: "key_1",
      expiresAt: new Date(Date.now() - 1),
    });

    await pressConnect("?choice=key_1");

    expect(readStateContent()).toBe("{}");
  });

  it("leads to the App's installation page for another account", async () => {
    const url = await pressConnect("?account=other");

    expect(url.href).toMatch(
      /^https:\/\/github\.com\/apps\/specify-test\/installations\/new\?state=/,
    );
  });

  it("never leaves for GitHub from a server with no App", async () => {
    for (const name of [
      "GITHUB_APP_ID",
      "GITHUB_PRIVATE_KEY",
      "GITHUB_CLIENT_ID",
      "GITHUB_CLIENT_SECRET",
    ]) {
      vi.stubEnv(name, "");
    }

    expect((await pressConnect()).href).toBe(
      `${BASE_URL}/integrations?github=app-unavailable`,
    );
  });

  it("never leaves for GitHub when it does not know the App", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    appRequest.mockRejectedValue(new Error("Not Found"));

    expect((await pressConnect()).href).toBe(
      `${BASE_URL}/integrations?github=app-unavailable`,
    );
    expect(store.rows()).toHaveLength(0);
    error.mockRestore();
  });

  it("refuses a member who is neither owner nor admin", async () => {
    installPrisma.member.findFirst.mockResolvedValue(null);

    expect((await pressConnect()).href).toBe(
      `${BASE_URL}/integrations?github=forbidden`,
    );
    expect(store.rows()).toHaveLength(0);
  });

  it("sends a signed out caller to sign in first", async () => {
    getSession.mockResolvedValue(null);

    expect((await pressConnect("?choice=key_1")).href).toBe(
      `${BASE_URL}/login?nextUrl=${encodeURIComponent(`${BASE_URL}/api/github/install`)}`,
    );
  });
});

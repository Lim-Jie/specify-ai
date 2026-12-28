import { verificationTestDouble } from "@/app/_domains/integration/_helpers/github/verification-test-double";
import { createGitHubState } from "@/app/_domains/integration/_services/github/create-github-state";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const BASE_URL = "https://app.test";
const OWNER = { userId: "user_1", organizationId: "org_1" };

const {
  verification,
  appPrisma,
  getSession,
  getFullOrganization,
  appRequest,
  convert,
} = vi.hoisted(() => {
  const stored = { current: null as unknown };
  return {
    verification: { current: null as unknown },
    appPrisma: {
      member: { findFirst: vi.fn() },
      user: { findUnique: vi.fn() },
      gitHubApp: {
        findUnique: vi.fn(() => Promise.resolve(stored.current)),
        upsert: vi.fn(({ create }: { create: unknown }) => {
          stored.current = create;
        }),
        clear: () => {
          stored.current = null;
        },
      },
      gitHubInstallation: { deleteMany: vi.fn() },
      $transaction: vi.fn(),
      get verification() {
        return verification.current;
      },
    },
    getSession: vi.fn(),
    getFullOrganization: vi.fn(),
    appRequest: vi.fn(),
    convert: vi.fn(),
  };
});

vi.mock("@workspace/db", () => ({ prisma: appPrisma }));
vi.mock("@/server/auth", () => ({
  auth: { api: { getSession, getFullOrganization } },
}));
vi.mock("@/app/_domains/integration/_services/github/github-app", () => ({
  getAppOctokit: () => ({ request: appRequest }),
}));
vi.mock("@octokit/core", () => ({
  Octokit: class {
    request = convert;
  },
}));

const { GET } = await import("./route");

const store = verificationTestDouble();
verification.current = store.table;

async function comeBack(parameters: { code?: string; state?: string }) {
  const query = new URLSearchParams(parameters);
  const response = await GET(
    new NextRequest(`${BASE_URL}/api/github/app?${query}`),
  );
  return response.headers.get("location");
}

function openState(owner = OWNER) {
  return createGitHubState({
    purpose: "app",
    owner,
    content: { replacedAppId: null },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  store.clear();
  appPrisma.gitHubApp.clear();
  vi.stubEnv("BETTER_AUTH_URL", BASE_URL);
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  for (const name of [
    "GITHUB_APP_ID",
    "GITHUB_PRIVATE_KEY",
    "GITHUB_CLIENT_ID",
    "GITHUB_CLIENT_SECRET",
    "GITHUB_WEBHOOK_SECRET",
  ]) {
    vi.stubEnv(name, "");
  }
  getSession.mockResolvedValue({ user: { id: OWNER.userId } });
  getFullOrganization.mockResolvedValue({ id: OWNER.organizationId });
  appPrisma.member.findFirst.mockResolvedValue({ id: "member_1" });
  appPrisma.user.findUnique.mockResolvedValue({ role: "admin" });
  appRequest.mockResolvedValue({ data: { slug: "specify-test" } });
  convert.mockResolvedValue({
    data: {
      id: 7,
      client_id: "Iv1.client",
      client_secret: "client-secret",
      pem: "private-key",
      webhook_secret: null,
    },
  });
});

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/github/app", () => {
  it("stores the App, then goes on to its installation", async () => {
    const location = await comeBack({ code: "c0de", state: await openState() });

    expect(location).toMatch(
      /^https:\/\/github\.com\/apps\/specify-test\/installations\/new\?state=[\da-f]{64}$/,
    );
    expect(appPrisma.gitHubApp.upsert).toHaveBeenCalledOnce();
  });

  it("stops at the dashboard for an administrator who may not connect", async () => {
    appPrisma.member.findFirst.mockResolvedValue(null);

    await expect(
      comeBack({ code: "c0de", state: await openState() }),
    ).resolves.toBe(`${BASE_URL}/integrations?github=app-created`);
  });

  it.each([
    ["made up", () => Promise.resolve("made-up")],
    [
      "opened by another person",
      () => openState({ userId: "user_2", organizationId: "org_1" }),
    ],
    [
      "opened to connect an account",
      () => createGitHubState({ purpose: "connect", owner: OWNER }),
    ],
  ])("refuses a state that was %s", async (_case, getState) => {
    await expect(
      comeBack({ code: "c0de", state: await getState() }),
    ).resolves.toBe(`${BASE_URL}/integrations?github=expired`);
    expect(convert).not.toHaveBeenCalled();
  });

  it("accepts a state once", async () => {
    const state = await openState();
    await comeBack({ code: "c0de", state });

    await expect(comeBack({ code: "c0de", state })).resolves.toBe(
      `${BASE_URL}/integrations?github=expired`,
    );
    expect(convert).toHaveBeenCalledOnce();
  });

  it("refuses a person who does not run the server", async () => {
    appPrisma.user.findUnique.mockResolvedValue({ role: null });

    await expect(
      comeBack({ code: "c0de", state: await openState() }),
    ).resolves.toBe(`${BASE_URL}/integrations?github=app-failed`);
    expect(convert).not.toHaveBeenCalled();
  });

  it("saves nothing when GitHub refuses the code", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    convert.mockRejectedValue(new Error("Not Found"));

    await expect(
      comeBack({ code: "c0de", state: await openState() }),
    ).resolves.toBe(`${BASE_URL}/integrations?github=app-failed`);
    expect(appPrisma.gitHubApp.upsert).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("comes back to the dashboard when the App cannot be saved", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    appPrisma.$transaction.mockRejectedValueOnce(new Error("private-key"));

    await expect(
      comeBack({ code: "c0de", state: await openState() }),
    ).resolves.toBe(`${BASE_URL}/integrations?github=app-failed`);
    expect(JSON.stringify(error.mock.calls)).not.toContain("private-key");
    error.mockRestore();
  });

  it("keeps the code out of the sign-in address", async () => {
    getSession.mockResolvedValue(null);

    const location = await comeBack({ code: "c0de", state: "abc" });

    expect(location).toContain(`${BASE_URL}/login?nextUrl=`);
    expect(location).not.toContain("c0de");
  });
});

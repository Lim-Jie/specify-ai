/**
 * What a User coming back from GitHub observes: the redirect, and whether
 * anything was connected. The address is registered with the GitHub App as its
 * Callback URL and Setup URL, and the integrations screen reads the `github`
 * parameter, so a test here that has to change is a changed contract.
 */

import { verificationTestDouble } from "@/app/_domains/integration/_helpers/github/verification-test-double";
import { createGitHubState } from "@/app/_domains/integration/_services/github/create-github-state";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const BASE_URL = "https://app.test";
const INSTALLATION_ID = 42;
const CODE = "oauth_code";
const OWNER = { userId: "user_1", organizationId: "org_1" };

const {
  verification,
  setupPrisma,
  getSession,
  getFullOrganization,
  appRequest,
  installationRequest,
  getUserOctokit,
  userRequest,
} = vi.hoisted(() => ({
  verification: { current: null as unknown },
  setupPrisma: {
    member: { findFirst: vi.fn() },
    gitHubInstallation: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    get verification() {
      return verification.current;
    },
  },
  getSession: vi.fn(),
  getFullOrganization: vi.fn(),
  appRequest: vi.fn(),
  installationRequest: vi.fn(),
  getUserOctokit: vi.fn(),
  userRequest: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: setupPrisma }));
vi.mock("@/server/auth", () => ({
  auth: { api: { getSession, getFullOrganization } },
}));
vi.mock("@/app/_domains/integration/_services/github/github-app", () => ({
  getAppOctokit: () => ({ request: appRequest }),
  getInstallationOctokit: () => ({ request: installationRequest }),
  getUserOctokit,
}));

const { GET } = await import("./route");

const store = verificationTestDouble();
verification.current = store.table;

type ReturnParameters = {
  code?: string;
  state?: string;
  installation_id?: string;
  setup_action?: string;
  error?: string;
};

function comeBack(parameters: ReturnParameters) {
  const query = new URLSearchParams(parameters);
  return GET(new NextRequest(`${BASE_URL}/api/github/setup?${query}`));
}

function openState(installationId?: number, owner = OWNER) {
  return createGitHubState({
    purpose: "connect",
    owner,
    content: { installationId },
  });
}

function location(response: Response) {
  return response.headers.get("location") ?? "";
}

function outcome(response: Response) {
  const url = new URL(location(response));
  expect(`${url.origin}${url.pathname}`).toBe(`${BASE_URL}/integrations`);
  return url.searchParams.get("github");
}

function installation(id: number, login = `account-${id}`) {
  return {
    id,
    suspended_at: null,
    account: { login, type: "Organization", avatar_url: "" },
  };
}

function gitHubLists(...installations: ReturnType<typeof installation>[]) {
  userRequest.mockImplementation((route: string) =>
    Promise.resolve({
      data:
        route === "GET /user/installations"
          ? { installations }
          : { total_count: 3 },
    }),
  );
}

function refusedCode(reason: string) {
  return Object.assign(new Error(reason), {
    status: 400,
    response: { data: { error: reason } },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  store.clear();
  vi.stubEnv("BETTER_AUTH_URL", BASE_URL);
  vi.stubEnv("GITHUB_APP_ID", "7");
  vi.stubEnv("GITHUB_PRIVATE_KEY", "key");
  vi.stubEnv("GITHUB_CLIENT_ID", "Iv1.client");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "secret");
  getSession.mockResolvedValue({ user: { id: OWNER.userId } });
  getFullOrganization.mockResolvedValue({ id: OWNER.organizationId });
  setupPrisma.member.findFirst.mockResolvedValue({ id: "member_1" });
  setupPrisma.gitHubInstallation.findMany.mockResolvedValue([]);
  getUserOctokit.mockResolvedValue({ request: userRequest });
  gitHubLists(installation(7), installation(INSTALLATION_ID, "acme"));
  installationRequest.mockResolvedValue({ data: { total_count: 3 } });
  appRequest.mockResolvedValue({ data: { slug: "specify-test" } });
});

afterEach(() => vi.unstubAllEnvs());

describe("a return with a chosen installation", () => {
  it("connects it and lands on the integrations screen", async () => {
    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("connected");
    expect(getUserOctokit).toHaveBeenCalledWith(CODE);
    expect(setupPrisma.gitHubInstallation.create).toHaveBeenCalledWith({
      data: {
        organizationId: OWNER.organizationId,
        installationId: INSTALLATION_ID,
        installedById: "member_1",
        accountLogin: "acme",
        accountType: "Organization",
        accountAvatarUrl: null,
      },
    });
  });

  it("connects the one just installed when the App authorizes on install", async () => {
    const response = await comeBack({
      code: CODE,
      state: await openState(),
      installation_id: String(INSTALLATION_ID),
      setup_action: "install",
    });

    expect(outcome(response)).toBe("connected");
  });

  it("asks for the authorization when the installation comes without one", async () => {
    const response = await comeBack({
      state: await openState(),
      installation_id: String(INSTALLATION_ID),
      setup_action: "install",
    });

    const url = new URL(location(response));
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://github.com/login/oauth/authorize",
    );
    expect(url.searchParams.get("redirect_uri")).toBe(
      `${BASE_URL}/api/github/setup`,
    );
    expect(setupPrisma.gitHubInstallation.create).not.toHaveBeenCalled();

    const next = await comeBack({
      code: CODE,
      state: url.searchParams.get("state") ?? "",
    });
    expect(outcome(next)).toBe("connected");
  });

  it("finds it on a later page of the person's installations", async () => {
    const fullPage = Array.from({ length: 100 }, (_, index) =>
      installation(index + 1000),
    );
    userRequest
      .mockResolvedValueOnce({ data: { installations: fullPage } })
      .mockResolvedValueOnce({
        data: { installations: [installation(INSTALLATION_ID)] },
      });

    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("connected");
  });
});

describe("a return with no installation chosen", () => {
  it("offers the accounts that have the App and connects none", async () => {
    const response = await comeBack({ code: CODE, state: await openState() });

    expect(outcome(response)).toBe("choose");
    expect(setupPrisma.gitHubInstallation.create).not.toHaveBeenCalled();
    const [row] = store.rows();
    expect(row?.identifier).toBe("github-choices:user_1:org_1");
    expect(row?.value).toContain('"login":"acme"');
  });

  it("goes on to the installation when no account has the App", async () => {
    gitHubLists();

    const response = await comeBack({ code: CODE, state: await openState() });

    expect(location(response)).toMatch(
      /^https:\/\/github\.com\/apps\/specify-test\/installations\/new\?state=[\da-f]{64}$/,
    );
  });

  it("does not offer an account another organization has connected", async () => {
    gitHubLists(installation(INSTALLATION_ID));
    setupPrisma.gitHubInstallation.findMany.mockResolvedValue([
      { installationId: INSTALLATION_ID },
    ]);

    const response = await comeBack({ code: CODE, state: await openState() });

    expect(location(response)).toContain("/installations/new");
  });
});

describe("what is refused", () => {
  afterEach(() => {
    expect(setupPrisma.gitHubInstallation.create).not.toHaveBeenCalled();
    expect(setupPrisma.gitHubInstallation.update).not.toHaveBeenCalled();
  });

  it("refuses a made-up state before it uses the code", async () => {
    const response = await comeBack({
      code: CODE,
      state: "made-up",
      installation_id: String(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("expired");
    expect(getUserOctokit).not.toHaveBeenCalled();
  });

  it.each([
    ["another person", { userId: "user_2", organizationId: "org_1" }],
    ["another organization", { userId: "user_1", organizationId: "org_2" }],
  ])("refuses a state opened by %s", async (_case, stranger) => {
    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID, stranger),
    });

    expect(outcome(response)).toBe("expired");
    expect(getUserOctokit).not.toHaveBeenCalled();
  });

  it("starts over when the return has no state, and trusts nothing in it", async () => {
    const response = await comeBack({
      code: CODE,
      installation_id: String(INSTALLATION_ID),
    });

    expect(location(response)).toBe(`${BASE_URL}/api/github/install`);
    expect(getUserOctokit).not.toHaveBeenCalled();
  });

  it("refuses a code alone", async () => {
    expect(outcome(await comeBack({ code: CODE }))).toBe("expired");
  });

  it("refuses an installation the person cannot access", async () => {
    gitHubLists(installation(7));

    const response = await comeBack({
      code: CODE,
      state: await openState(),
      installation_id: String(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("unverified");
  });

  it("refuses an installation the person can open only in part", async () => {
    installationRequest.mockResolvedValue({ data: { total_count: 4 } });

    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("partial-access");
  });

  it("refuses an installation another organization has connected", async () => {
    setupPrisma.gitHubInstallation.findMany.mockResolvedValue([
      { id: "row_1", installationId: INSTALLATION_ID, organizationId: "org_2" },
    ]);

    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("taken");
  });

  it.each([
    ["bad_verification_code", "unverified"],
    ["incorrect_client_credentials", "app-unavailable"],
  ])("answers GitHub's %s with %s", async (reason, expected) => {
    getUserOctokit.mockRejectedValue(refusedCode(reason));

    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe(expected);
  });

  it("comes back to the dashboard when GitHub cannot be reached", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    installationRequest.mockRejectedValue(new Error("fetch failed"));

    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("failed");
    error.mockRestore();
  });

  it("reports an authorization the person declined", async () => {
    const response = await comeBack({
      error: "access_denied",
      state: await openState(),
    });

    expect(outcome(response)).toBe("declined");
  });

  it("reports an installation that waits for an owner's approval", async () => {
    expect(outcome(await comeBack({ setup_action: "request" }))).toBe(
      "requested",
    );
  });

  it("refuses a member who is neither owner nor admin", async () => {
    setupPrisma.member.findFirst.mockResolvedValue(null);

    const response = await comeBack({
      code: CODE,
      state: await openState(INSTALLATION_ID),
    });

    expect(outcome(response)).toBe("forbidden");
    expect(getUserOctokit).not.toHaveBeenCalled();
  });

  it("refuses a caller with no active organization", async () => {
    getFullOrganization.mockResolvedValue(null);

    expect(outcome(await comeBack({ code: CODE }))).toBe("no-organization");
  });

  it("sends a signed out caller to sign in, and back to this server", async () => {
    getSession.mockResolvedValue(null);

    const response = await comeBack({ code: CODE, state: "abc" });

    expect(location(response)).toBe(
      `${BASE_URL}/login?nextUrl=${encodeURIComponent(
        `${BASE_URL}/api/github/setup?code=${CODE}&state=abc`,
      )}`,
    );
  });
});

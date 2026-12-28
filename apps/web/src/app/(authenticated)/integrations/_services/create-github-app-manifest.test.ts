import { verificationTestDouble } from "@/app/_domains/integration/_helpers/github/verification-test-double";
import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateGitHubAppManifestSchema } from "./create-github-app-manifest.schema";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { createGitHubAppManifest } =
  await import("./create-github-app-manifest");

type Db = NonNullable<Parameters<typeof createGitHubAppManifest>[1]>;

const store = verificationTestDouble();

function createManifest(gitHubOrganization: string, role = "admin") {
  const db = {
    user: { findUnique: vi.fn().mockResolvedValue({ role }) },
    gitHubApp: { findUnique: vi.fn().mockResolvedValue({ appId: 3 }) },
    verification: store.table,
  } as unknown as Db;
  return createGitHubAppManifest(
    { gitHubOrganization, headers: new Headers(), userId: "user_1" },
    db,
  );
}

beforeEach(() => {
  store.clear();
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("BETTER_AUTH_URL", "https://feedback.example.com");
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
});
afterEach(() => vi.unstubAllEnvs());

describe("createGitHubAppManifest", () => {
  it.each([
    ["", "https://github.com/settings/apps/new"],
    ["acme", "https://github.com/organizations/acme/settings/apps/new"],
  ])("posts the App of %j to %s", async (organization, address) => {
    const { action, manifest } = await createManifest(organization);

    expect(action).toMatch(new RegExp(`^${address}\\?state=[\\da-f]{64}$`));
    expect(JSON.parse(manifest)).toMatchObject({
      redirect_url: "https://feedback.example.com/api/github/app",
    });
  });

  it("remembers the App in use, so only that one is replaced", async () => {
    await createManifest("");

    expect(store.rows()[0]?.value).toBe('{"replacedAppId":3}');
  });

  it("opens no request for a person who does not run the server", async () => {
    await expect(createManifest("", "user")).rejects.toThrow(ForbiddenError);
    expect(store.rows()).toHaveLength(0);
  });
});

describe("CreateGitHubAppManifestSchema", () => {
  it.each(["", "acme", "acme-corp-2", " acme "])("accepts %j", (name) => {
    expect(
      CreateGitHubAppManifestSchema.safeParse({ gitHubOrganization: name })
        .success,
    ).toBe(true);
  });

  it.each(["acme/..", "-acme", "acme--corp", "a b", "a".repeat(40)])(
    "refuses %j",
    (name) => {
      expect(
        CreateGitHubAppManifestSchema.safeParse({ gitHubOrganization: name })
          .success,
      ).toBe(false);
    },
  );
});

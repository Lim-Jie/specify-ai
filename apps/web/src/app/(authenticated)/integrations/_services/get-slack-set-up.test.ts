import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { getSlackSetUp } = await import("./get-slack-set-up");

type Db = NonNullable<Parameters<typeof getSlackSetUp>[1]>;

function getSetUp(membership: { role: string } | null) {
  const db = {
    member: { findFirst: vi.fn().mockResolvedValue(membership) },
  } as unknown as Db;
  return getSlackSetUp({ headers: new Headers(), userId: "user_1" }, db);
}

beforeEach(() => {
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("BETTER_AUTH_URL", "https://feedback.example.com");
  vi.stubEnv("SLACK_CLIENT_ID", "client_id");
  vi.stubEnv("SLACK_CLIENT_SECRET", "client_secret");
  vi.stubEnv("SLACK_TOKEN_ENCRYPTION_KEY", "");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
});
afterEach(() => vi.unstubAllEnvs());

describe("getSlackSetUp", () => {
  it("offers both ways where the server has a Slack app and an https address", async () => {
    await expect(getSetUp({ role: "admin" })).resolves.toEqual({
      canConnect: true,
      isInPlan: true,
      canStoreToken: true,
      isOAuthAvailable: true,
    });
  });

  it.each(["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"])(
    "offers a token alone without %s",
    async (name) => {
      vi.stubEnv(name, "");

      await expect(getSetUp({ role: "owner" })).resolves.toMatchObject({
        isOAuthAvailable: false,
        canStoreToken: true,
      });
    },
  );

  it("offers a token alone on localhost, where Slack sends nobody back", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

    await expect(getSetUp({ role: "owner" })).resolves.toMatchObject({
      isOAuthAvailable: false,
    });
  });

  it("lets a plain member look, not connect", async () => {
    await expect(getSetUp({ role: "member" })).resolves.toMatchObject({
      canConnect: false,
    });
  });

  it("refuses a person of another organization", async () => {
    await expect(getSetUp(null)).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
  });
});

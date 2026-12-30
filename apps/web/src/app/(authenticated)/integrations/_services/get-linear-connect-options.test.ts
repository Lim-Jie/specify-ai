import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { getLinearConnectOptions } =
  await import("./get-linear-connect-options");

type Db = NonNullable<Parameters<typeof getLinearConnectOptions>[1]>;

function getOptions(member: { role: string } | null) {
  return getLinearConnectOptions({ headers: new Headers(), userId: "user_1" }, {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
  } as unknown as Db);
}

beforeEach(() => {
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  vi.stubEnv("LINEAR_CLIENT_ID", "");
  vi.stubEnv("LINEAR_CLIENT_SECRET", "");
  vi.stubEnv("LINEAR_TOKEN_ENCRYPTION_KEY", "");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
});
afterEach(() => vi.unstubAllEnvs());

describe("getLinearConnectOptions", () => {
  it.each([
    ["owner", true],
    ["admin", true],
    ["member", false],
  ])("lets an %s connect: %s", async (role, canConnect) => {
    await expect(getOptions({ role })).resolves.toMatchObject({ canConnect });
  });

  it("refuses somebody who is not in the active organization", async () => {
    await expect(getOptions(null)).rejects.toThrow(ForbiddenError);
  });

  it.each([
    ["", "", false],
    ["client-id", "", false],
    ["client-id", "client-secret", true],
  ])(
    "offers the app of client id %j and secret %j: %s",
    async (clientId, clientSecret, hasOAuth) => {
      vi.stubEnv("LINEAR_CLIENT_ID", clientId);
      vi.stubEnv("LINEAR_CLIENT_SECRET", clientSecret);

      await expect(getOptions({ role: "admin" })).resolves.toMatchObject({
        hasOAuth,
      });
    },
  );

  it("says when no encryption key is set", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(getOptions({ role: "admin" })).resolves.toMatchObject({
      canStoreToken: false,
    });
  });
});

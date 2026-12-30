import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getFullOrganization } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { encryptToken } =
  await import("@/app/_domains/integration/_services/linear/token-crypto");
const { disconnectLinear } = await import("./disconnect-linear");

type Db = NonNullable<Parameters<typeof disconnectLinear>[1]>;

const request = vi.fn();
const deleteMany = vi.fn();

function disconnect(connectedWith: string, member: object | null = {}) {
  return disconnectLinear({ headers: new Headers(), userId: "user_1" }, {
    member: { findFirst: vi.fn().mockResolvedValue(member) },
    linearInstallation: {
      findUnique: vi.fn().mockResolvedValue({
        accessToken: encryptToken("stored-secret"),
        connectedWith,
      }),
      deleteMany,
    },
  } as unknown as Db);
}

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubGlobal("fetch", request);
  request.mockReset().mockResolvedValue(new Response(null, { status: 200 }));
  deleteMany.mockReset();
  getFullOrganization.mockResolvedValue({ id: "org_1" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("disconnectLinear", () => {
  it("leaves an API key valid, which is its owner's to delete", async () => {
    await disconnect("api_key");

    expect(request).not.toHaveBeenCalled();
    expect(deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { organizationId: "org_1" },
    });
  });

  it("revokes the authorization of the app", async () => {
    await disconnect("oauth");

    expect(request).toHaveBeenCalledExactlyOnceWith(
      "https://api.linear.app/oauth/revoke",
      {
        method: "POST",
        headers: { Authorization: "Bearer stored-secret" },
      },
    );
    expect(deleteMany).toHaveBeenCalledOnce();
  });

  it("refuses a person who does not run the organization", async () => {
    await expect(disconnect("api_key", null)).rejects.toThrow(ForbiddenError);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});

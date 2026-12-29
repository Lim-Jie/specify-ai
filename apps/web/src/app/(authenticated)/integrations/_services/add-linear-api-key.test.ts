import {
  ACME_API_KEY,
  createAcmeLinearDouble,
} from "@/app/_domains/integration/_helpers/linear/linear-api-test-double";
import { DomainError, ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddLinearApiKeySchema } from "./add-linear-api-key.schema";

const { getFullOrganization, send } = vi.hoisted(() => ({
  getFullOrganization: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));
vi.mock("@/server/inngest", () => ({ inngest: { send } }));

const { decryptToken } =
  await import("@/app/_domains/integration/_services/linear/token-crypto");
const { addLinearApiKey } = await import("./add-linear-api-key");

type Db = NonNullable<Parameters<typeof addLinearApiKey>[1]>;
type Row = Record<string, unknown> & {
  organizationId: string;
  linearOrgId: string;
};
type Member = { organizationId: string; userId: string; role: string };

const linear = createAcmeLinearDouble();
let members: Member[];
let rows: Row[];

/** One row per Organization and per workspace, as the table has it. */
const db = {
  member: {
    findFirst: async ({
      where,
    }: {
      where: { organizationId: string; userId: string; role: { in: string[] } };
    }) =>
      members.find(
        ({ organizationId, userId, role }) =>
          organizationId === where.organizationId &&
          userId === where.userId &&
          where.role.in.includes(role),
      )
        ? { id: "member_1" }
        : null,
  },
  linearInstallation: {
    findUnique: async ({
      where,
    }: {
      where: { organizationId?: string; linearOrgId?: string };
    }) =>
      rows.find(
        (row) =>
          row.organizationId === where.organizationId ||
          row.linearOrgId === where.linearOrgId,
      ) ?? null,
    upsert: async ({
      where,
      update,
      create,
    }: {
      where: { organizationId: string };
      update: Row;
      create: Row;
    }) => {
      const current = rows.find(
        (row) => row.organizationId === where.organizationId,
      );
      if (
        rows.some(
          (row) => row !== current && row.linearOrgId === create.linearOrgId,
        )
      ) {
        return Promise.reject(new Error("Unique constraint failed"));
      }
      if (current) Object.assign(current, update);
      else rows.push({ ...create });
      return { id: "installation_1" };
    },
  },
  projectLinearLink: { updateMany: vi.fn() },
} as unknown as Db;

const addKey = (apiKey: string, userId = "user_admin") =>
  addLinearApiKey({ apiKey, headers: new Headers(), userId }, db);

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubEnv("LINEAR_TOKEN_ENCRYPTION_KEY", "");
  vi.stubGlobal("fetch", linear.fetch);
  linear.failWith(null);
  linear.operations.length = 0;
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  send.mockReset().mockResolvedValue(undefined);
  members = [
    { organizationId: "org_1", userId: "user_admin", role: "admin" },
    { organizationId: "org_1", userId: "user_member", role: "member" },
    { organizationId: "org_2", userId: "user_other", role: "owner" },
  ];
  rows = [];
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("addLinearApiKey", () => {
  it("connects the workspace the key opens, and stores the key encrypted", async () => {
    const answer = await addKey(ACME_API_KEY);

    // Only the name goes back to the browser.
    expect(answer).toEqual({ workspaceName: "Acme" });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      organizationId: "org_1",
      linearOrgId: "linear_org_acme",
      connectedWith: "api_key",
      keyOwnerName: "Priya Raman",
      healthState: "connected",
      refreshToken: null,
      tokenExpiresAt: null,
      issuesSeenUntil: expect.any(Date),
    });
    expect(JSON.stringify(rows)).not.toContain(ACME_API_KEY);
    expect(decryptToken(rows[0]!.accessToken as string)).toBe(ACME_API_KEY);
    expect(JSON.stringify(send.mock.calls)).not.toContain(ACME_API_KEY);
  });

  it("replaces a refused key and keeps where the looks had got to", async () => {
    const seenUntil = new Date("2026-01-01T00:00:00.000Z");
    rows = [
      {
        organizationId: "org_1",
        linearOrgId: "linear_org_acme",
        connectedWith: "api_key",
        healthState: "reconnect_required",
        issuesSeenUntil: seenUntil,
      },
    ];

    await addKey(ACME_API_KEY);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      healthState: "connected",
      issuesSeenUntil: seenUntil,
    });
  });

  it("saves nothing when Linear refuses the key", async () => {
    await expect(addKey("lin_api_test_wrong")).rejects.toThrow(
      /does not accept this API key/,
    );
    expect(rows).toEqual([]);
  });

  it.each([
    ["a plain member", "user_member"],
    ["an owner of another organization", "user_other"],
    ["somebody who is in none", "user_nobody"],
  ])("refuses %s before Linear is asked", async (_, userId) => {
    await expect(addKey(ACME_API_KEY, userId)).rejects.toThrow(ForbiddenError);
    expect(linear.operations).toEqual([]);
    expect(rows).toEqual([]);
  });

  it("refuses without an active organization", async () => {
    getFullOrganization.mockResolvedValue(null);

    await expect(addKey(ACME_API_KEY)).rejects.toThrow(
      "No active organization.",
    );
    expect(linear.operations).toEqual([]);
  });

  it("names the variable to set when the key cannot be stored", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(addKey(ACME_API_KEY)).rejects.toThrow(
      /LINEAR_TOKEN_ENCRYPTION_KEY or VOICE_TOKEN_ENCRYPTION_KEY/,
    );
    expect(linear.operations).toEqual([]);
  });

  it("does not say which organization already has the workspace", async () => {
    rows = [
      {
        organizationId: "org_2",
        linearOrgId: "linear_org_acme",
        linearOrgName: "Acme",
      },
    ];

    const error = await addKey(ACME_API_KEY).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainError);
    expect((error as Error).message).toMatch(
      /already connected to another Specify organization/,
    );
    expect((error as Error).message).not.toContain("org_2");
    expect(rows).toHaveLength(1);
  });

  it("keeps the linked workspace when the key opens another one", async () => {
    rows = [
      {
        organizationId: "org_1",
        linearOrgId: "linear_org_globex",
        linearOrgName: "Globex",
      },
    ];

    await expect(addKey(ACME_API_KEY)).rejects.toThrow(
      /opens the workspace Acme, but Globex is connected/,
    );
    expect(rows[0]).toMatchObject({ linearOrgId: "linear_org_globex" });
  });
});

describe("AddLinearApiKeySchema", () => {
  it("takes a key with the spaces it was copied with", () => {
    expect(
      AddLinearApiKeySchema.parse({ apiKey: ` ${ACME_API_KEY}\n` }),
    ).toEqual({ apiKey: ACME_API_KEY });
  });

  it("refuses an empty one", () => {
    expect(AddLinearApiKeySchema.safeParse({ apiKey: " " }).success).toBe(
      false,
    );
  });
});

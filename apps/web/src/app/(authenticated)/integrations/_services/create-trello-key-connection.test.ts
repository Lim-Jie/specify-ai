import {
  createFakeTrello,
  FAKE_API_KEY,
  FAKE_TOKEN,
} from "@/app/_domains/integration/_services/trello/_fake-trello";
import { BadRequestError, ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Member = {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
};
type MemberQuery = {
  where: {
    organizationId: string;
    userId: string;
    role?: { in: string[] };
  };
};

const getFullOrganization = vi.fn();
const upsertInstallation = vi.fn();
const findInstallation = vi.fn();
const updateLinks = vi.fn();
const inngestSend = vi.fn();
let members: Member[];

const prismaDouble = {
  member: {
    findFirst: ({ where }: MemberQuery) =>
      Promise.resolve(
        members.find(
          (member) =>
            member.organizationId === where.organizationId &&
            member.userId === where.userId &&
            (!where.role || where.role.in.includes(member.role)),
        ) ?? null,
      ),
  },
  trelloInstallation: {
    findUnique: findInstallation,
    upsert: upsertInstallation,
  },
  projectTrelloLink: { updateMany: updateLinks },
};

vi.mock("@workspace/db", () => ({ prisma: prismaDouble }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));
vi.mock("@/server/inngest", () => ({ inngest: { send: inngestSend } }));

const deleteTrelloBoardWebhooks = vi.fn();
vi.mock(
  "@/app/_domains/integration/_services/trello/delete-trello-board-webhooks",
  () => ({ deleteTrelloBoardWebhooks }),
);

const { decryptToken } =
  await import("@/app/_domains/integration/_services/trello/token-crypto");
const { createTrelloKeyConnection } =
  await import("./create-trello-key-connection");

const input = {
  apiKey: FAKE_API_KEY,
  token: FAKE_TOKEN,
  headers: new Headers(),
  userId: "user_owner",
};

let trello: ReturnType<typeof createFakeTrello>;

beforeEach(() => {
  vi.clearAllMocks();
  trello = createFakeTrello();
  vi.stubGlobal("fetch", trello.fetch);
  vi.stubEnv("TRELLO_TOKEN_ENCRYPTION_KEY", "");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "d".repeat(64));
  getFullOrganization.mockResolvedValue({ id: "org_1" });
  findInstallation.mockResolvedValue(null);
  upsertInstallation.mockResolvedValue({ id: "installation_1" });
  inngestSend.mockResolvedValue(undefined);
  members = [
    {
      id: "member_owner",
      organizationId: "org_1",
      userId: "user_owner",
      role: "owner",
    },
    {
      id: "member_admin",
      organizationId: "org_1",
      userId: "user_admin",
      role: "admin",
    },
    {
      id: "member_plain",
      organizationId: "org_1",
      userId: "user_plain",
      role: "member",
    },
  ];
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("createTrelloKeyConnection", () => {
  it.each(["user_owner", "user_admin"])(
    "connects for %s, in the name Trello answers with",
    async (userId) => {
      await expect(
        createTrelloKeyConnection({ ...input, userId }),
      ).resolves.toEqual({ memberDisplayName: "Specify Bot" });

      const [[{ where, create }]] = upsertInstallation.mock.calls as [
        [{ where: object; create: Record<string, string> }],
      ];
      expect(where).toEqual({ organizationId: "org_1" });
      expect(create).toMatchObject({
        organizationId: "org_1",
        connectionMethod: "api_key",
        memberDisplayName: "Specify Bot",
        healthState: "connected",
        refreshToken: null,
        tokenExpiresAt: null,
      });
      expect(decryptToken(create.apiKey ?? "")).toBe(FAKE_API_KEY);
      expect(decryptToken(create.accessToken ?? "")).toBe(FAKE_TOKEN);
    },
  );

  it("asks for a look at the boards linked before", async () => {
    await createTrelloKeyConnection(input);

    expect(inngestSend).toHaveBeenCalledWith({
      name: "trello/boards.sync-requested",
      data: { installationId: "installation_1" },
    });
  });

  it("asks for the Statuses that waited for the connection", async () => {
    await createTrelloKeyConnection(input);

    expect(inngestSend).toHaveBeenCalledWith({
      name: "trello/installation.connected",
      data: { installationId: "installation_1" },
    });
  });

  it("connects even while the queue is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    inngestSend.mockRejectedValue(new Error("queue unreachable"));

    await expect(createTrelloKeyConnection(input)).resolves.toBeDefined();
  });

  it("refuses a plain member, and asks Trello nothing", async () => {
    await expect(
      createTrelloKeyConnection({ ...input, userId: "user_plain" }),
    ).rejects.toThrow(
      new ForbiddenError("Only owners and admins can connect Trello."),
    );
    expect(trello.requests).toEqual([]);
    expect(upsertInstallation).not.toHaveBeenCalled();
  });

  it("refuses the owner of another organization", async () => {
    getFullOrganization.mockResolvedValue({ id: "org_2" });

    await expect(createTrelloKeyConnection(input)).rejects.toThrow(
      ForbiddenError,
    );
    expect(trello.requests).toEqual([]);
    expect(upsertInstallation).not.toHaveBeenCalled();
  });

  it("refuses a session without an active organization", async () => {
    getFullOrganization.mockResolvedValue(null);

    await expect(createTrelloKeyConnection(input)).rejects.toThrow(
      new BadRequestError("No active organization."),
    );
  });

  it("names the variable to set on a server that cannot store the key", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(createTrelloKeyConnection(input)).rejects.toThrow(
      "Set VOICE_TOKEN_ENCRYPTION_KEY in its environment",
    );
    expect(trello.requests).toEqual([]);
  });

  it.each([
    {
      case: "an unknown key",
      values: { apiKey: "f".repeat(32) },
      message: "Trello does not know this API key.",
    },
    {
      case: "a revoked token",
      values: { token: `ATTA${"gone".repeat(18)}` },
      message: "It may be incomplete, revoked, or made for another API key.",
    },
    {
      case: "the secret as the token",
      values: { token: "0123456789abcdef".repeat(4) },
      message: "It looks like the secret shown next to the API key.",
    },
  ])("saves nothing with $case, and says so", async ({ values, message }) => {
    const refusal = await createTrelloKeyConnection({
      ...input,
      ...values,
    }).catch((error: unknown) => error);

    expect(refusal).toBeInstanceOf(BadRequestError);
    expect(String(refusal)).toContain(message);
    for (const value of Object.values(values)) {
      expect(String(refusal)).not.toContain(value);
    }
    expect(upsertInstallation).not.toHaveBeenCalled();
  });

  it("says to wait when Trello has had too many requests", async () => {
    trello.isRateLimited = true;

    await expect(createTrelloKeyConnection(input)).rejects.toThrow(
      "Wait 15 minutes",
    );
  });

  it("says Trello could not be reached, and logs neither value", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );

    await expect(createTrelloKeyConnection(input)).rejects.toThrow(
      "Trello could not be reached from this server. Nothing was saved.",
    );
    const logged = log.mock.calls.flat().map(String).join(" ");
    expect(logged).not.toContain(FAKE_API_KEY);
    expect(logged).not.toContain(FAKE_TOKEN);
  });

  it("removes the webhooks of a working OAuth connection it replaces", async () => {
    findInstallation.mockResolvedValue({
      healthState: "connected",
      projectLinks: [{ webhookId: "webhook_1" }],
    });

    await createTrelloKeyConnection(input);

    expect(deleteTrelloBoardWebhooks).toHaveBeenCalledWith("org_1", [
      "webhook_1",
    ]);
  });
});

import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getFullOrganization = vi.fn();

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@/server/auth", () => ({ auth: { api: { getFullOrganization } } }));

const { getTrelloSetUp } = await import("./get-trello-set-up");

type FakeDb = NonNullable<Parameters<typeof getTrelloSetUp>[1]>;

const fakeDb = (role: string | null) =>
  ({
    member: {
      findFirst: vi.fn().mockResolvedValue(role === null ? null : { role }),
    },
  }) as unknown as FakeDb;

const input = { headers: new Headers(), userId: "user_1" };

describe("getTrelloSetUp", () => {
  beforeEach(() => {
    getFullOrganization.mockResolvedValue({ id: "org_1" });
    vi.stubEnv("TRELLO_CLIENT_ID", "");
    vi.stubEnv("TRELLO_CLIENT_SECRET", "");
    vi.stubEnv("TRELLO_TOKEN_ENCRYPTION_KEY", "");
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "e".repeat(64));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("offers the API key alone on a server without an OAuth client", async () => {
    await expect(getTrelloSetUp(input, fakeDb("admin"))).resolves.toEqual({
      canConnect: true,
      canStore: true,
      hasOAuth: false,
    });
  });

  it("offers OAuth once both of its variables are set", async () => {
    vi.stubEnv("TRELLO_CLIENT_ID", "client-id");
    await expect(getTrelloSetUp(input, fakeDb("owner"))).resolves.toMatchObject(
      { hasOAuth: false },
    );

    vi.stubEnv("TRELLO_CLIENT_SECRET", "client-secret");
    await expect(getTrelloSetUp(input, fakeDb("owner"))).resolves.toMatchObject(
      { hasOAuth: true },
    );
  });

  it("tells a server that cannot store a connection", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(getTrelloSetUp(input, fakeDb("owner"))).resolves.toMatchObject(
      { canStore: false },
    );
  });

  it("offers a plain member nothing", async () => {
    await expect(
      getTrelloSetUp(input, fakeDb("member")),
    ).resolves.toMatchObject({ canConnect: false });
  });

  it("refuses someone outside the organization", async () => {
    await expect(getTrelloSetUp(input, fakeDb(null))).rejects.toThrow(
      new ForbiddenError("Access denied."),
    );
  });
});

import {
  ACME_API_KEY,
  createAcmeLinearDouble,
} from "@/app/_domains/integration/_helpers/linear/linear-api-test-double";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

const { encryptToken } = await import("./token-crypto");
const { runWithLinearClient } = await import("./run-with-linear-client");
const {
  LinearKeyRefusedError,
  LinearNotConnectedError,
  LinearPermissionError,
} = await import("./linear-errors");

type Db = NonNullable<Parameters<typeof runWithLinearClient>[2]>;

const linear = createAcmeLinearDouble();

function connect(installation: Record<string, unknown> | null) {
  const updateMany = vi.fn();
  const db = {
    linearInstallation: {
      findUnique: vi.fn().mockResolvedValue(installation),
      updateMany,
    },
  } as unknown as Db;
  return { db, updateMany };
}

function keyInstallation(apiKey: string, healthState = "connected") {
  return {
    id: "installation_1",
    connectedWith: "api_key",
    healthState,
    accessToken: encryptToken(apiKey),
  };
}

const createIssue = (db: Db) =>
  runWithLinearClient(
    "org_1",
    (client) => client.createIssue({ teamId: "team_web", title: "A comment" }),
    db,
  );

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
  vi.stubGlobal("fetch", linear.fetch);
  linear.keys.set("lin_api_test_reader", {
    ownerName: "Sam",
    permissions: ["read"],
  });
  linear.failWith(null);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("runWithLinearClient with an API key", () => {
  it("signs the request with the stored key", async () => {
    const { db } = connect(keyInstallation(ACME_API_KEY));

    await expect(createIssue(db)).resolves.toMatchObject({ success: true });
  });

  it("marks the connection when Linear no longer accepts the key", async () => {
    const installation = keyInstallation("lin_api_test_deleted");
    const { db, updateMany } = connect(installation);

    await expect(createIssue(db)).rejects.toThrow(LinearKeyRefusedError);
    // The stored key is part of the condition: a key pasted since stays.
    expect(updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: "installation_1", accessToken: installation.accessToken },
      data: { healthState: "reconnect_required" },
    });
  });

  it("keeps the connection when only a permission is missing", async () => {
    const { db, updateMany } = connect(keyInstallation("lin_api_test_reader"));

    await expect(createIssue(db)).rejects.toThrow(LinearPermissionError);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("keeps the connection when Linear cannot be reached", async () => {
    linear.failWith("unreachable");
    const { db, updateMany } = connect(keyInstallation(ACME_API_KEY));

    await expect(createIssue(db)).rejects.toThrow(/fetch failed/i);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("asks Linear nothing with a key it already refused", async () => {
    const { db } = connect(keyInstallation(ACME_API_KEY, "reconnect_required"));
    const before = linear.operations.length;

    await expect(createIssue(db)).rejects.toThrow(LinearKeyRefusedError);
    expect(linear.operations).toHaveLength(before);
  });
});

describe("runWithLinearClient without a connection", () => {
  it("says that Linear is not connected", async () => {
    await expect(createIssue(connect(null).db)).rejects.toThrow(
      LinearNotConnectedError,
    );
  });
});

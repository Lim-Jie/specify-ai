import {
  ConflictError,
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGitHubApp } from "./create-github-app";
import { decryptGitHubAppSecrets } from "./github-app-crypto";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("@octokit/core", () => ({
  Octokit: class {
    request = request;
  },
}));

type Db = NonNullable<Parameters<typeof createGitHubApp>[1]>;

const CREATED_APP = {
  id: 7,
  client_id: "Iv1.client",
  client_secret: "client-secret",
  pem: "private-key",
  webhook_secret: "webhook-secret",
};

function fakeDb({
  role = "admin",
  current = null,
}: { role?: string | null; current?: { appId: number } | null } = {}) {
  return {
    user: { findUnique: vi.fn().mockResolvedValue({ role }) },
    gitHubApp: {
      findUnique: vi.fn().mockResolvedValue(current),
      upsert: vi.fn(),
    },
    gitHubInstallation: { deleteMany: vi.fn() },
    $transaction: vi.fn().mockResolvedValue([]),
  };
}

function create(db: ReturnType<typeof fakeDb>, replacedAppId: number | null) {
  return createGitHubApp(
    { code: "manifest-code", userId: "user_1", replacedAppId },
    db as unknown as Db,
  );
}

beforeEach(() => {
  request.mockReset().mockResolvedValue({ data: CREATED_APP });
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
});
afterEach(() => vi.unstubAllEnvs());

describe("createGitHubApp", () => {
  it("stores the App with its secrets encrypted", async () => {
    const db = fakeDb();

    await expect(create(db, null)).resolves.toBe(true);

    expect(request).toHaveBeenCalledWith(
      "POST /app-manifests/{code}/conversions",
      { code: "manifest-code" },
    );
    const { create: row } = db.gitHubApp.upsert.mock.calls[0]?.[0] as {
      create: { secretsCiphertext: string };
    };
    expect(row).toMatchObject({ appId: 7, clientId: "Iv1.client" });
    expect(JSON.stringify(row)).not.toMatch(/-secret|private-key/);
    expect(decryptGitHubAppSecrets(row.secretsCiphertext)).toEqual({
      privateKey: "private-key",
      clientSecret: "client-secret",
      webhookSecret: "webhook-secret",
    });
  });

  it("drops the installations of the App it replaces", async () => {
    const db = fakeDb({ current: { appId: 3 } });

    await create(db, 3);

    expect(db.gitHubInstallation.deleteMany).toHaveBeenCalledOnce();
  });

  it("refuses to replace an App saved since the request was made", async () => {
    const db = fakeDb({ current: { appId: 3 } });

    await expect(create(db, null)).rejects.toThrow(ConflictError);
    expect(request).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("answers false when GitHub refuses the code, and logs no code", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    request.mockRejectedValue(new Error("Not Found: manifest-code"));
    const db = fakeDb();

    await expect(create(db, null)).resolves.toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(JSON.stringify(error.mock.calls)).not.toContain("manifest-code");
    error.mockRestore();
  });

  it("refuses a person who does not run the server", async () => {
    await expect(create(fakeDb({ role: null }), null)).rejects.toThrow(
      ForbiddenError,
    );
    expect(request).not.toHaveBeenCalled();
  });

  it("refuses everyone on the cloud instance, admins included", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");

    await expect(create(fakeDb(), null)).rejects.toThrow(ForbiddenError);
    expect(request).not.toHaveBeenCalled();
  });

  it("refuses while the settings name an App", async () => {
    vi.stubEnv("GITHUB_APP_ID", "1");

    await expect(create(fakeDb(), null)).rejects.toThrow(
      PreconditionFailedError,
    );
    expect(request).not.toHaveBeenCalled();
  });

  it("refuses before the code is spent when nothing can be encrypted", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");

    await expect(create(fakeDb(), null)).rejects.toThrow(
      PreconditionFailedError,
    );
    expect(request).not.toHaveBeenCalled();
  });
});

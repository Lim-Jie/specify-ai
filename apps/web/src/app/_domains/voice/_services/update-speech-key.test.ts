import {
  BadRequestError,
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import { makeAssistantDb } from "../_helpers/assistant-db-test-double";
import { deleteSpeechKey } from "./delete-speech-key";
import { getSpeechKey } from "./get-speech-key";
import { updateSpeechKey } from "./update-speech-key";
import { UpdateSpeechKeySchema } from "./update-speech-key.schema";

type Input = Parameters<typeof updateSpeechKey>[0];
type Db = NonNullable<Parameters<typeof updateSpeechKey>[1]>;
type Store = ReturnType<typeof makeAssistantDb>;

const KEY = "made-up-speech-WXYZ";
const input: Input = {
  organizationId: "org_1",
  userId: "user_1",
  provider: "soniox",
  apiKey: KEY,
  region: "eu",
};
const provider = vi.fn<typeof fetch>();

const run = ({ db }: Store, change: Partial<Input> = {}) =>
  updateSpeechKey({ ...input, ...change }, db as unknown as Db);
const read = ({ db }: Store) =>
  getSpeechKey({ organizationId: "org_1" }, db as unknown as Db);

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubGlobal("fetch", provider);
  provider.mockResolvedValue(Response.json({ models: [] }));
});

afterEach(() => {
  provider.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("updateSpeechKey", () => {
  it("keeps a checked key encrypted, and the agent reads it back", async () => {
    const store = makeAssistantDb();
    await run(store);
    expect(store.state.speechKey).toMatchObject({
      provider: "soniox",
      region: "eu",
      lastFour: "WXYZ",
    });
    expect(JSON.stringify(store.state.speechKey)).not.toContain(KEY);
    expect(await read(store)).toEqual({
      provider: "soniox",
      apiKey: KEY,
      region: "eu",
    });
  });

  it("gives no region to a provider without any", async () => {
    const store = makeAssistantDb();
    await run(store, { provider: "deepgram" });
    expect(await read(store)).toMatchObject({ region: null });
  });

  it("says that a Soniox key belongs to one region", async () => {
    provider.mockResolvedValue(new Response(null, { status: 401 }));
    const store = makeAssistantDb();
    await expect(run(store)).rejects.toThrow(BadRequestError);
    await expect(run(store)).rejects.toThrow("the region European Union");
    expect(store.state.speechKey).toBeNull();
  });

  it("saves nothing while the provider does not answer", async () => {
    provider.mockRejectedValue(new TypeError("fetch failed"));
    await expect(run(makeAssistantDb())).rejects.toThrow(
      PreconditionFailedError,
    );
  });

  it("refuses to keep a key that it could not encrypt", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");
    await expect(run(makeAssistantDb())).rejects.toThrow(
      "Set VOICE_TOKEN_ENCRYPTION_KEY",
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it.each(["member", null])("refuses the role %s", async (role) => {
    const store = makeAssistantDb({ role, speechKey: { provider: "soniox" } });
    await expect(run(store)).rejects.toThrow(ForbiddenError);
    const removal = deleteSpeechKey(input, store.db as unknown as Db);
    await expect(removal).rejects.toThrow(ForbiddenError);
    expect(provider).not.toHaveBeenCalled();
    expect(store.state.speechKey).toEqual({ provider: "soniox" });
  });

  it("forgets a removed key", async () => {
    const store = makeAssistantDb();
    await run(store);
    await deleteSpeechKey(input, store.db as unknown as Db);
    expect(await read(store)).toBeNull();
  });

  it("fails on a key it cannot read, rather than leaving it out", async () => {
    const store = makeAssistantDb();
    await run(store);
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    await expect(read(store)).rejects.toThrow();
  });
});

describe("UpdateSpeechKeySchema", () => {
  const { userId: _userId, ...form } = input;

  it("joins a key that was copied with a line break", () => {
    const parsed = UpdateSpeechKeySchema.parse({ ...form, apiKey: " ab\ncd " });
    expect(parsed.apiKey).toBe("abcd");
  });

  it.each(["", "  ", "ключ", "a".repeat(501)])("refuses %j", (apiKey) => {
    expect(UpdateSpeechKeySchema.safeParse({ ...form, apiKey }).success).toBe(
      false,
    );
  });
});

import {
  BadRequestError,
  ForbiddenError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import {
  connectionRow,
  makeAssistantDb,
} from "../_helpers/assistant-db-test-double";
import { aiKeyCipher } from "./ai-key-crypto";
import { updateAiKey } from "./update-ai-key";

type Input = Parameters<typeof updateAiKey>[0];
type Db = NonNullable<Parameters<typeof updateAiKey>[1]>;

const KEY = "sk-made-up-WXYZ";
const input: Input = {
  organizationId: "org_1",
  userId: "user_1",
  provider: "openai",
  apiKey: KEY,
  baseUrl: "",
  model: "",
};
const provider = vi.fn<typeof fetch>();

const answerWith = (...ids: string[]) =>
  provider.mockImplementation(() =>
    Promise.resolve(Response.json({ data: ids.map((id) => ({ id })) })),
  );

const run = (
  { db }: ReturnType<typeof makeAssistantDb>,
  change: Partial<Input> = {},
) => updateAiKey({ ...input, ...change }, db as unknown as Db);

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubGlobal("fetch", provider);
  answerWith("gpt-6.2-sol", "gpt-6.1-terra");
});

afterEach(() => {
  provider.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("updateAiKey", () => {
  it("keeps a checked key encrypted, puts it in use, with a fast model", async () => {
    const store = makeAssistantDb();
    expect(await run(store)).toEqual({
      organizationId: "org_1",
      provider: "openai",
      isNew: true,
    });
    const [row] = store.state.connections;
    expect(row).toMatchObject({
      kind: "api_key",
      provider: "openai",
      lastFour: "WXYZ",
      model: "gpt-6.1-terra",
      baseUrl: null,
    });
    expect(JSON.stringify(row)).not.toContain(KEY);
    expect(aiKeyCipher.decrypt(String(row?.ciphertext))).toBe(KEY);
    expect(store.state.organization.aiConnectionInUse).toBe("api_key:openai");
  });

  it("keeps the keys of other providers", async () => {
    const claude = connectionRow("api_key", "anthropic");
    const store = makeAssistantDb({ connections: [claude] });
    await run(store);
    expect(store.state.connections).toHaveLength(2);
  });

  it("replaces a key without changing what is in use, or its model", async () => {
    const stored = connectionRow("api_key", "openai", { model: "gpt-6.2-sol" });
    const store = makeAssistantDb({
      connections: [stored],
      organization: { aiConnectionInUse: "api_key:anthropic" },
    });
    expect(await run(store)).toMatchObject({ isNew: false });
    expect(store.state.connections).toMatchObject([
      { lastFour: "WXYZ", model: "gpt-6.2-sol" },
    ]);
    expect(store.state.organization.aiConnectionInUse).toBe(
      "api_key:anthropic",
    );
  });

  it.each(["member", null])("refuses the role %s", async (role) => {
    const store = makeAssistantDb({ role });
    await expect(run(store)).rejects.toThrow(ForbiddenError);
    expect(provider).not.toHaveBeenCalled();
    expect(store.state.connections).toEqual([]);
  });

  it("refuses to keep a key that it could not encrypt", async () => {
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "");
    await expect(run(makeAssistantDb())).rejects.toThrow(
      "Set VOICE_TOKEN_ENCRYPTION_KEY",
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it.each([
    [401, BadRequestError, "OpenAI did not accept this key."],
    [403, BadRequestError, "OpenAI knows this key, but"],
    [429, PreconditionFailedError, "OpenAI did not answer"],
    [503, PreconditionFailedError, "OpenAI did not answer"],
  ])("saves nothing after a %i", async (status, kind, message) => {
    provider.mockResolvedValue(
      Response.json({ error: { message: `Bad key ${KEY}` } }, { status }),
    );
    const store = makeAssistantDb();
    const failure: unknown = await run(store).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(kind);
    expect(String(failure)).toContain(message);
    expect(String(failure)).not.toContain(KEY);
    expect(store.state).toMatchObject({ connections: [], organization: {} });
  });

  it("refuses a key that no model answers to", async () => {
    answerWith("text-embedding-3-large");
    await expect(run(makeAssistantDb())).rejects.toThrow("it can use no model");
  });

  describe("at an address of one's own", () => {
    const own = {
      provider: "custom",
      apiKey: "",
      baseUrl: "http://localhost:11434/v1",
    } as const;

    it("needs no key, and takes the first model of its list", async () => {
      answerWith("llama");
      const store = makeAssistantDb();
      await run(store, own);
      expect(store.state.connections).toMatchObject([
        { ciphertext: null, lastFour: null, model: "llama", ...urlOf(own) },
      ]);
      const [, init] = provider.mock.calls[0] ?? [];
      expect(new Headers(init?.headers).has("authorization")).toBe(false);
    });

    it("takes a typed model where there is no list", async () => {
      provider.mockResolvedValue(new Response(null, { status: 404 }));
      const store = makeAssistantDb();
      await expect(run(store, own)).rejects.toThrow("lists no models");
      await run(store, { ...own, model: "my-model" });
      expect(store.state.connections).toMatchObject([{ model: "my-model" }]);
    });

    it("is refused on a server, which reaches other addresses", async () => {
      vi.stubEnv("BASE_URL", "https://specify.example.com");
      await expect(
        run(makeAssistantDb(), { ...own, baseUrl: "http://10.0.0.1/v1" }),
      ).rejects.toThrow(PreconditionFailedError);
      expect(provider).not.toHaveBeenCalled();
    });

    it("is ignored for a known provider, whose key goes only there", async () => {
      const store = makeAssistantDb();
      await run(store, { baseUrl: "http://evil.test/v1" });
      const [address] = provider.mock.calls[0] ?? [];
      expect(address).toBe("https://api.openai.com/v1/models");
      expect(store.state.connections).toMatchObject([{ baseUrl: null }]);
    });
  });
});

const urlOf = ({ baseUrl }: { baseUrl: string }) => ({ baseUrl });

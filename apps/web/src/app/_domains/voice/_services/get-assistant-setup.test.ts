import { ForbiddenError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execFile = vi.hoisted(() => vi.fn());
vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("node:child_process", () => ({ execFile }));

import {
  connectionRow,
  CREATED_AT,
  makeAssistantDb,
} from "../_helpers/assistant-db-test-double";
import { programPrints } from "../_helpers/program-test-double";
import { aiKeyCipher } from "./ai-key-crypto";
import { getAssistantSetup } from "./get-assistant-setup";

type Db = NonNullable<Parameters<typeof getAssistantSetup>[1]>;
type State = Parameters<typeof makeAssistantDb>[0];

const PLAN = "chatgpt.tokens.use.direct";
const KEY = "a-made-up-key";
const person = { organizationId: "org_1", userId: "user_1" };

const run = (state: State = {}) =>
  getAssistantSetup(person, makeAssistantDb(state).db as unknown as Db);

const keyRow = (provider: string, more = {}) =>
  connectionRow("api_key", provider, {
    ciphertext: aiKeyCipher.encrypt(KEY),
    lastFour: "-key",
    ...more,
  });
const chatGptSignIn = (more = {}) => ({
  accessToken: aiKeyCipher.encrypt(KEY),
  refreshToken: aiKeyCipher.encrypt(KEY),
  scopes: ["openid", PLAN],
  email: "ada@acme.test",
  ...more,
});
const chatGptRow = () => connectionRow("subscription", "openai");
const speechKey = () => ({
  provider: "soniox",
  region: "eu",
  lastFour: "-key",
  ciphertext: aiKeyCipher.encrypt(KEY),
  updatedAt: CREATED_AT,
});

beforeEach(() => {
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  programPrints(execFile, null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("getAssistantSetup", () => {
  it("refuses somebody outside the Organization", async () => {
    await expect(run({ role: null })).rejects.toThrow(ForbiddenError);
  });

  it("finds nothing ready on a new instance", async () => {
    expect(await run()).toMatchObject({
      canUpdate: true,
      canStore: true,
      keys: [],
      subscriptions: {
        claude: { isReady: false, signIn: null },
        chatGpt: { status: "signed_out", hasAccount: false },
        grok: { isConnected: false },
      },
      speech: { key: null, server: null },
      isAiReady: false,
      isSpeechReady: false,
    });
  });

  it("is ready with either a plan or a key", async () => {
    expect(await run({ connections: [keyRow("mistral")] })).toMatchObject({
      keys: [{ provider: "mistral", isInUse: true, isReady: true }],
      isAiReady: true,
    });
    programPrints(execFile, '{"loggedIn":true,"subscriptionType":"max"}');
    expect(await run()).toMatchObject({
      subscriptions: {
        claude: { isInUse: true, isReady: true, signIn: { plan: "Max" } },
      },
      isAiReady: true,
    });
  });

  it("knows what takes over from the one in use", async () => {
    const connections = [
      keyRow("mistral", { createdAt: new Date("2026-12-01") }),
      keyRow("openai"),
    ];
    const mistral = { kind: "api_key", provider: "mistral" };
    const openai = { kind: "api_key", provider: "openai" };
    const claude = { kind: "subscription", provider: "anthropic" };
    expect(await run({ connections })).toMatchObject({
      inUse: openai,
      successor: mistral,
    });
    const organization = { aiConnectionInUse: "subscription:anthropic" };
    expect(await run({ connections, organization })).toMatchObject({
      inUse: claude,
      successor: openai,
    });
    expect(await run()).toMatchObject({ inUse: claude, successor: null });
  });

  it("tells no key, token or sign-in to anybody", async () => {
    const setup = await run({
      connections: [keyRow("mistral"), chatGptRow()],
      chatGpt: chatGptSignIn(),
      speechKey: speechKey(),
    });
    const told = JSON.stringify(setup);
    expect(told).not.toContain(KEY);
    expect(told).not.toMatch(/ciphertext|token/i);
    expect(setup.speech.key).toEqual({
      provider: "soniox",
      region: "eu",
      lastFour: "-key",
      savedAt: CREATED_AT,
      isReady: true,
    });
  });

  it("tells whose account and which address only to who may change it", async () => {
    const state = () => ({
      connections: [
        keyRow("custom", { baseUrl: "http://10.0.0.1/v1" }),
        chatGptRow(),
      ],
      chatGpt: chatGptSignIn(),
    });
    expect(await run(state())).toMatchObject({
      keys: [{ baseUrl: "http://10.0.0.1/v1" }],
      subscriptions: { chatGpt: { email: "ada@acme.test" } },
    });
    expect(await run({ ...state(), role: "member" })).toMatchObject({
      canUpdate: false,
      keys: [{ baseUrl: null }],
      subscriptions: { chatGpt: { email: null, status: "connected" } },
    });
  });

  it.each([
    ["ended", { accessToken: null }],
    ["no_plan", { scopes: ["openid"] }],
  ])(
    "says that ChatGPT is %s, and that nothing runs on it",
    async (...facts) => {
      const [status, change] = facts;
      const connections = [chatGptRow()];
      const chatGpt = chatGptSignIn(change);
      expect(await run({ connections, chatGpt })).toMatchObject({
        subscriptions: { chatGpt: { status, isReady: false, isInUse: true } },
        isAiReady: false,
      });
    },
  );

  it("is not ready with a key that this server cannot read any more", async () => {
    const connections = [keyRow("mistral")];
    const speech = speechKey();
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    expect(await run({ connections, speechKey: speech })).toMatchObject({
      keys: [{ isReady: false }],
      isAiReady: false,
      isSpeechReady: false,
    });
  });

  it("does not run on Grok once the agent refused its program", async () => {
    const settings = {
      agentModels: { subscription: null, server: null, grokRefused: true },
    };
    const connections = [connectionRow("subscription", "xai")];
    expect(await run({ connections, settings })).toMatchObject({
      subscriptions: { grok: { isRefused: true, isReady: false } },
      isAiReady: false,
    });
  });

  it.each([
    [[], false],
    [[{ id: "grok-9", name: "Grok 9" }], true],
  ])("runs on Grok once its models are known: %j", async (models, isReady) => {
    const settings = { agentModels: { grok: models, grokRefused: false } };
    const connections = [connectionRow("subscription", "xai")];
    expect(await run({ connections, settings })).toMatchObject({
      subscriptions: { grok: { hasModels: isReady, isReady } },
      isAiReady: isReady,
    });
  });

  it("does not wait for the Grok program, not even while it is in use", async () => {
    const connections = [connectionRow("subscription", "xai")];
    expect(await run({ connections })).toMatchObject({
      subscriptions: { grok: { isConnected: true } },
    });
    const programs = execFile.mock.calls.map(([program]: unknown[]) => program);
    expect(programs).toEqual(["claude"]);
  });

  it("counts what the voice server brings itself", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    const server = [{ id: "claude-opus-5-5", name: "Opus 5.5" }];
    const settings = {
      agentModels: { subscription: null, server, speech: "deepgram" },
    };
    expect(await run({ settings })).toMatchObject({
      subscriptions: null,
      hasServerKey: true,
      speech: { key: null, server: "deepgram" },
      isAiReady: true,
      isSpeechReady: true,
    });
  });

  it("asks a server for no plan, and runs it on no address of one's own", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    const connections = [
      keyRow("custom", { baseUrl: "http://10.0.0.1/v1" }),
      chatGptRow(),
    ];
    expect(await run({ connections })).toMatchObject({
      subscriptions: null,
      keys: [{ provider: "custom", isUsableHere: false, isInUse: false }],
      isAiReady: false,
    });
    expect(execFile).not.toHaveBeenCalled();
  });
});

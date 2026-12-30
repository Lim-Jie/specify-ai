import type { OfferedModel } from "@workspace/voice-protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { modelsApiResponse } from "../_helpers/models-api-test-double";
import { aiKeyCipher } from "./ai-key-crypto";
import { listAiModels } from "./list-ai-models";

const KEY = "sk-ant-api03-a-key-WXYZ";
const MINUTE_MS = 60_000;
const OPUS = { id: "claude-opus-5-6", name: "Opus 5.6" };
const HAIKU = { id: "claude-haiku-5-5", name: "Haiku 5.5" };

const claude = vi.fn<typeof fetch>();
let organizations = 0;

/** One that no other test has asked for: what is listed is kept. */
function organizationWith(apiKey: string) {
  organizations += 1;
  return keep(`org_${organizations}`, apiKey);
}

function keep(organizationId: string, apiKey: string) {
  const ciphertext = aiKeyCipher.encrypt(apiKey);
  return {
    organizationId,
    connection: { kind: "api_key", provider: "anthropic" } as const,
    fingerprint: ciphertext,
    readSecret: () => ({
      apiKey: aiKeyCipher.decrypt(ciphertext),
      baseUrl: null,
    }),
  };
}

function answerWith(model: OfferedModel) {
  claude.mockImplementation(() => Promise.resolve(modelsApiResponse([model])));
}

const keysSent = () =>
  claude.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get("authorization"),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubGlobal("fetch", claude);
  answerWith(OPUS);
});

afterEach(() => {
  claude.mockReset();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("listAiModels", () => {
  it("asks once an hour", async () => {
    const organization = organizationWith(KEY);
    await Promise.all([listAiModels(organization), listAiModels(organization)]);
    expect(await listAiModels(organization)).toEqual([OPUS]);
    expect(claude).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60 * MINUTE_MS);
    await listAiModels(organization);
    expect(claude).toHaveBeenCalledTimes(2);
  });

  it("keeps one Organization's list from another, and from another key", async () => {
    const first = organizationWith("sk-ant-api03-first");
    await listAiModels(first);
    answerWith(HAIKU);
    const second = organizationWith("sk-ant-api03-second");
    expect(await listAiModels(second)).toEqual([HAIKU]);
    const replaced = keep(first.organizationId, "sk-ant-api03-third");
    expect(await listAiModels(replaced)).toEqual([HAIKU]);
    expect(keysSent()).toEqual([
      "Bearer sk-ant-api03-first",
      "Bearer sk-ant-api03-second",
      "Bearer sk-ant-api03-third",
    ]);
  });

  it("keeps the list of one connection from another", async () => {
    const organization = organizationWith(KEY);
    await listAiModels(organization);
    claude.mockResolvedValue(Response.json({ data: [{ id: "gpt-6.1" }] }));
    const connection = { kind: "api_key", provider: "openai" } as const;
    expect(await listAiModels({ ...organization, connection })).toEqual([
      { id: "gpt-6.1", name: "gpt-6.1" },
    ]);
    expect(await listAiModels(organization)).toEqual([OPUS]);
  });

  it("asks again a minute after no answer, and logs nothing of the key", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    claude.mockImplementation(() =>
      Promise.resolve(
        Response.json(
          { error: { message: `${KEY} of ada@acme.test is disabled` } },
          { status: 401 },
        ),
      ),
    );
    const organization = organizationWith(KEY);
    expect(await listAiModels(organization)).toBeNull();
    expect(await listAiModels(organization)).toBeNull();
    expect(claude).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls).toEqual([
      ["[voice] Anthropic did not list its models: 401"],
    ]);

    answerWith(OPUS);
    vi.advanceTimersByTime(MINUTE_MS);
    expect(await listAiModels(organization)).toEqual([OPUS]);
  });

  it("keeps the last list while Claude does not answer", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const organization = organizationWith(KEY);
    await listAiModels(organization);

    claude.mockRejectedValue(new Error("offline"));
    vi.advanceTimersByTime(60 * MINUTE_MS);
    expect(await listAiModels(organization)).toEqual([OPUS]);
    vi.advanceTimersByTime(MINUTE_MS);
    expect(await listAiModels(organization)).toEqual([OPUS]);
    expect(claude).toHaveBeenCalledTimes(3);

    answerWith(HAIKU);
    vi.advanceTimersByTime(MINUTE_MS);
    expect(await listAiModels(organization)).toEqual([HAIKU]);
  });

  it("has no list for a key it cannot read", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const organization = organizationWith(KEY);
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    expect(await listAiModels(organization)).toBeNull();
    expect(claude).not.toHaveBeenCalled();
  });
});

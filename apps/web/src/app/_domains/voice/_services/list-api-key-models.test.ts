import type { OfferedModel } from "@workspace/voice-protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { modelsApiResponse } from "../_helpers/models-api-test-double";
import { anthropicKeyCipher } from "./anthropic-key-crypto";
import { listApiKeyModels } from "./list-api-key-models";

const KEY = "sk-ant-api03-a-key-WXYZ";
const MINUTE_MS = 60_000;
const OPUS = { id: "claude-opus-5-6", name: "Opus 5.6" };
const HAIKU = { id: "claude-haiku-5-5", name: "Haiku 5.5" };

const claude = vi.fn<typeof fetch>();
let organizations = 0;

/** One that no other test has asked for: what is listed is kept. */
function organizationWith(apiKey: string) {
  organizations += 1;
  return {
    organizationId: `org_${organizations}`,
    ciphertext: anthropicKeyCipher.encrypt(apiKey),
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

describe("listApiKeyModels", () => {
  it("asks once an hour", async () => {
    const organization = organizationWith(KEY);
    await Promise.all([
      listApiKeyModels(organization),
      listApiKeyModels(organization),
    ]);
    expect(await listApiKeyModels(organization)).toEqual([OPUS]);
    expect(claude).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60 * MINUTE_MS);
    await listApiKeyModels(organization);
    expect(claude).toHaveBeenCalledTimes(2);
  });

  it("keeps one Organization's list from another, and from another key", async () => {
    const first = organizationWith("sk-ant-api03-first");
    await listApiKeyModels(first);
    answerWith(HAIKU);
    const second = organizationWith("sk-ant-api03-second");
    expect(await listApiKeyModels(second)).toEqual([HAIKU]);
    const replaced = {
      ...first,
      ciphertext: anthropicKeyCipher.encrypt("sk-ant-api03-third"),
    };
    expect(await listApiKeyModels(replaced)).toEqual([HAIKU]);
    expect(keysSent()).toEqual([
      "Bearer sk-ant-api03-first",
      "Bearer sk-ant-api03-second",
      "Bearer sk-ant-api03-third",
    ]);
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
    expect(await listApiKeyModels(organization)).toBeNull();
    expect(await listApiKeyModels(organization)).toBeNull();
    expect(claude).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls).toEqual([
      ["[voice] Claude did not list its models: 401"],
    ]);

    answerWith(OPUS);
    vi.advanceTimersByTime(MINUTE_MS);
    expect(await listApiKeyModels(organization)).toEqual([OPUS]);
  });

  it("keeps the last list while Claude does not answer", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const organization = organizationWith(KEY);
    await listApiKeyModels(organization);

    claude.mockRejectedValue(new Error("offline"));
    vi.advanceTimersByTime(60 * MINUTE_MS);
    expect(await listApiKeyModels(organization)).toEqual([OPUS]);
    vi.advanceTimersByTime(MINUTE_MS);
    expect(await listApiKeyModels(organization)).toEqual([OPUS]);
    expect(claude).toHaveBeenCalledTimes(3);

    answerWith(HAIKU);
    vi.advanceTimersByTime(MINUTE_MS);
    expect(await listApiKeyModels(organization)).toEqual([HAIKU]);
  });

  it("has no list for a key it cannot read", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const organization = organizationWith(KEY);
    vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "cd".repeat(32));
    expect(await listApiKeyModels(organization)).toBeNull();
    expect(claude).not.toHaveBeenCalled();
  });
});

import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import type { AiProvider } from "@workspace/voice-protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db", () => ({ prisma: {} }));

import {
  connectionRow,
  makeAssistantDb,
} from "../_helpers/assistant-db-test-double";
import { aiKeyCipher } from "./ai-key-crypto";
import { updateAiModel } from "./update-ai-model";

type Db = NonNullable<Parameters<typeof updateAiModel>[1]>;

const provider = vi.fn<typeof fetch>();
let organizations = 0;

function run(
  { db }: ReturnType<typeof makeAssistantDb>,
  name: AiProvider,
  model: string,
) {
  // One that no other test has asked for: what a provider lists is kept.
  organizations += 1;
  const organizationId = `org_${organizations}`;
  return updateAiModel(
    {
      connection: { organizationId, kind: "api_key", provider: name },
      model,
      userId: "user_1",
    },
    db as unknown as Db,
  );
}

const storeWith = (name: AiProvider, role = "admin") =>
  makeAssistantDb({
    role,
    connections: [
      connectionRow("api_key", name, {
        ciphertext: aiKeyCipher.encrypt("a-key"),
        baseUrl: name === "custom" ? "http://localhost:1/v1" : null,
        model: "old",
      }),
    ],
  });

beforeEach(() => {
  vi.stubEnv("VOICE_TOKEN_ENCRYPTION_KEY", "ab".repeat(32));
  vi.stubGlobal("fetch", provider);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  provider.mockResolvedValue(Response.json({ data: [{ id: "listed" }] }));
});

afterEach(() => {
  provider.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("updateAiModel", () => {
  it("picks a model that the provider lists", async () => {
    const store = storeWith("mistral");
    await run(store, "mistral", "listed");
    expect(store.state.connections).toMatchObject([{ model: "listed" }]);
  });

  it("refuses one that it does not list", async () => {
    const store = storeWith("mistral");
    await expect(run(store, "mistral", "other")).rejects.toThrow(
      BadRequestError,
    );
    expect(store.state.connections).toMatchObject([{ model: "old" }]);
  });

  it("changes nothing while the provider does not answer", async () => {
    provider.mockRejectedValue(new TypeError("fetch failed"));
    await expect(run(storeWith("groq"), "groq", "listed")).rejects.toThrow(
      PreconditionFailedError,
    );
  });

  it("takes any model at an address of one's own", async () => {
    const store = storeWith("custom");
    await run(store, "custom", "my-model");
    expect(store.state.connections).toMatchObject([{ model: "my-model" }]);
  });

  it("leaves Claude's model to Admin", async () => {
    await expect(
      run(storeWith("anthropic"), "anthropic", "claude-opus-5-5"),
    ).rejects.toThrow(BadRequestError);
  });

  it("refuses what is not connected, and who may not change it", async () => {
    await expect(run(makeAssistantDb(), "mistral", "listed")).rejects.toThrow(
      NotFoundError,
    );
    await expect(
      run(storeWith("mistral", "member"), "mistral", "listed"),
    ).rejects.toThrow(ForbiddenError);
  });
});

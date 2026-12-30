import {
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execFile = vi.hoisted(() => vi.fn());
vi.mock("@workspace/db", () => ({ prisma: {} }));
vi.mock("node:child_process", () => ({ execFile }));

import {
  connectionRow,
  makeAssistantDb,
} from "../_helpers/assistant-db-test-double";
import { programPrints } from "../_helpers/program-test-double";
import type { getGrokSignIn } from "./get-grok-sign-in";
import { selectAiConnection } from "./select-ai-connection";

type Input = Parameters<typeof selectAiConnection>[0];
type Db = NonNullable<Parameters<typeof selectAiConnection>[1]>;

const person = { organizationId: "org_1", userId: "user_1" };
const claude: Input = {
  ...person,
  kind: "subscription",
  provider: "anthropic",
};
const mistral: Input = { ...person, kind: "api_key", provider: "mistral" };

const grok: Input = { ...person, kind: "subscription", provider: "xai" };

const run = (
  { db }: ReturnType<typeof makeAssistantDb>,
  input: Input,
  grokSignIn: Awaited<ReturnType<typeof getGrokSignIn>> = null,
) =>
  selectAiConnection(input, db as unknown as Db, () =>
    Promise.resolve(grokSignIn),
  );

beforeEach(() => {
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  programPrints(execFile, '{"loggedIn":true,"subscriptionType":"max"}');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("selectAiConnection", () => {
  it("puts another connected key in use", async () => {
    const store = makeAssistantDb({
      connections: [connectionRow("api_key", "mistral")],
      organization: { aiConnectionInUse: "api_key:openai" },
    });
    await run(store, mistral);
    expect(store.state.organization.aiConnectionInUse).toBe("api_key:mistral");
  });

  it("refuses what is not connected", async () => {
    await expect(run(makeAssistantDb(), mistral)).rejects.toThrow(
      NotFoundError,
    );
    const chatGpt = { ...claude, provider: "openai" } as const;
    await expect(run(makeAssistantDb(), chatGpt)).rejects.toThrow(
      NotFoundError,
    );
  });

  it.each(["member", null])("refuses the role %s", async (role) => {
    const connections = [connectionRow("api_key", "mistral")];
    const store = makeAssistantDb({ role, connections });
    await expect(run(store, mistral)).rejects.toThrow(ForbiddenError);
    expect(store.state.organization).toEqual({});
  });

  it("brings back Claude's sign-in after it was removed", async () => {
    const store = makeAssistantDb({
      organization: { claudeSubscriptionRemovedAt: new Date() },
    });
    await run(store, claude);
    expect(store.state.organization).toEqual({
      aiConnectionInUse: "subscription:anthropic",
      claudeSubscriptionRemovedAt: null,
    });
  });

  it.each([null, '{"loggedIn":false}'])(
    "refuses Claude while its program says %j",
    async (output) => {
      programPrints(execFile, output);
      const store = makeAssistantDb();
      await expect(run(store, claude)).rejects.toThrow("Sign in to Claude");
      expect(store.state.organization).toEqual({});
    },
  );

  it("connects Grok, on the first model of its plan", async () => {
    const agentModels = {
      grok: [{ id: "grok-9", name: "Grok 9" }],
      grokRefused: false,
    };
    const store = makeAssistantDb({ settings: { agentModels } });
    await run(store, grok, { isSignedIn: true, plan: "SuperGrok" });
    expect(store.state.organization.aiConnectionInUse).toBe("subscription:xai");
    expect(store.state.connections).toMatchObject([
      { kind: "subscription", provider: "xai", model: "grok-9" },
    ]);
  });

  it.each([
    ["is missing", null, {}, "Sign in to Grok"],
    ["is signed out", { isSignedIn: false, plan: null }, {}, "Sign in to Grok"],
    [
      "did not pass the check",
      { isSignedIn: true, plan: null },
      { grok: [], grokRefused: true },
      "could not be verified",
    ],
    [
      "has not told its models yet",
      { isSignedIn: true, plan: null },
      { grok: [], grokRefused: false },
      "not there yet",
    ],
  ])(
    "refuses Grok while its program %s",
    async (_, signIn, agentModels, reason) => {
      const store = makeAssistantDb({ settings: { agentModels } });
      await expect(run(store, grok, signIn)).rejects.toThrow(reason);
      expect(store.state.organization).toEqual({});
      expect(store.state.connections).toEqual([]);
    },
  );

  it("refuses every plan on a server", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    for (const provider of ["anthropic", "openai", "xai"] as const) {
      const connections = [connectionRow("subscription", provider)];
      const store = makeAssistantDb({ connections });
      await expect(run(store, { ...claude, provider })).rejects.toThrow(
        PreconditionFailedError,
      );
    }
    expect(execFile).not.toHaveBeenCalled();
  });
});

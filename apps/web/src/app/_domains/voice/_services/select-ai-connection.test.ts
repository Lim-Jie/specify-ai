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

const run = ({ db }: ReturnType<typeof makeAssistantDb>, input: Input) =>
  selectAiConnection(input, db as unknown as Db);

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

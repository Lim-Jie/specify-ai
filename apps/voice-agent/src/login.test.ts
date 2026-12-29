import { describe, expect, it } from "vitest";

import { chooseLogin } from "./login.js";

type Chosen = Parameters<typeof chooseLogin>[0];

const KEY = {
  kind: "api_key",
  provider: "openai",
  apiKey: "their-key",
  baseUrl: null,
} as const;
const PLAN = {
  kind: "subscription",
  provider: "openai",
  accessToken: "their-token",
  expiresAt: "2026-12-30T12:00:00.000Z",
} as const;
const OWN_ADDRESS = {
  ...KEY,
  provider: "custom",
  apiKey: null,
  baseUrl: "http://127.0.0.1:11434/v1",
} as const;

const server: Parameters<typeof chooseLogin>[1] = {
  anthropicApiKey: "server-key",
  canUseLocalLogin: false,
};
const ownComputer = { anthropicApiKey: undefined, canUseLocalLogin: true };

function choose(ai: Chosen["ai"], own: typeof server = server) {
  return chooseLogin(
    { ai, anthropicApiKey: null, claudeSubscription: false },
    own,
  );
}

describe("chooseLogin", () => {
  it("runs on the provider in use, by key", () => {
    expect(choose(KEY)).toEqual({
      kind: "api-key",
      provider: "openai",
      apiKey: "their-key",
      baseUrl: null,
    });
  });

  it("runs on a plan and on an own address, on the owner's computer", () => {
    expect(choose(PLAN, ownComputer)).toMatchObject({
      kind: "plan",
      accessToken: "their-token",
    });
    expect(choose({ ...PLAN, provider: "xai" }, ownComputer)).toEqual({
      kind: "local",
      provider: "xai",
    });
    expect(choose(OWN_ADDRESS, ownComputer)).toMatchObject({
      provider: "custom",
      baseUrl: OWN_ADDRESS.baseUrl,
    });
  });

  it.each([PLAN, { ...PLAN, provider: "xai" } as const, OWN_ADDRESS])(
    "refuses $provider by $kind on a server, whatever the dashboard says",
    (ai) => {
      expect(choose(ai)).toBeNull();
    },
  );

  it("never puts this server's Claude in the place of another provider", () => {
    expect(choose({ ...KEY, apiKey: null })).toBeNull();
    expect(choose({ ...OWN_ADDRESS, baseUrl: null }, ownComputer)).toBeNull();
  });

  it("keeps today's order for Claude", () => {
    const claude = { ...KEY, provider: "anthropic" } as const;
    expect(choose(claude)).toEqual({
      kind: "api-key",
      provider: "anthropic",
      apiKey: "their-key",
    });
    expect(choose(null)).toMatchObject({
      kind: "server-key",
      provider: "anthropic",
    });
    expect(choose(null, ownComputer)).toBeNull();
    expect(
      choose(
        { ...PLAN, provider: "anthropic", accessToken: null },
        ownComputer,
      ),
    ).toEqual({ kind: "local", provider: "anthropic" });
  });

  it("understands a dashboard that knows Claude only", () => {
    const older = { ai: undefined, claudeSubscription: true };
    expect(
      chooseLogin({ ...older, anthropicApiKey: "their-key" }, server),
    ).toMatchObject({ kind: "api-key", apiKey: "their-key" });
    expect(
      chooseLogin({ ...older, anthropicApiKey: null }, ownComputer),
    ).toEqual({ kind: "local", provider: "anthropic" });
  });
});

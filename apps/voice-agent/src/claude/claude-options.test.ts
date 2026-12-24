import { describe, expect, it } from "vitest";

import {
  assertOnlyPageTools,
  buildClaudeEnv,
  chooseClaudeLogin,
} from "./claude-options.js";

const TOOLS = ["read_page", "save_comment"];
const PAGE_SERVER = { name: "page", status: "connected" };

describe("assertOnlyPageTools", () => {
  it("accepts exactly the page tools", () => {
    const init = {
      tools: ["mcp__page__save_comment", "mcp__page__read_page"],
      mcp_servers: [PAGE_SERVER],
    };
    expect(() => {
      assertOnlyPageTools(init, TOOLS);
    }).not.toThrow();
  });

  it.each([
    ["a built-in tool", ["Bash"], [PAGE_SERVER], /Bash/],
    ["a connector's tool", ["mcp__gmail__send"], [PAGE_SERVER], /gmail/],
    [
      "a connector that has no tool yet",
      [],
      [PAGE_SERVER, { name: "figma", status: "pending" }],
      /server figma/,
    ],
  ])("refuses %s", (_, extraTools, servers, message) => {
    const init = {
      tools: ["mcp__page__read_page", "mcp__page__save_comment", ...extraTools],
      mcp_servers: servers,
    };
    expect(() => {
      assertOnlyPageTools(init, TOOLS);
    }).toThrow(message);
  });

  it("refuses when a page tool is missing", () => {
    const init = {
      tools: ["mcp__page__read_page"],
      mcp_servers: [PAGE_SERVER],
    };
    expect(() => {
      assertOnlyPageTools(init, TOOLS);
    }).toThrow(/mcp__page__save_comment/);
  });
});

describe("buildClaudeEnv", () => {
  const env = {
    PATH: "/bin",
    HOME: "/home/agent",
    VOICE_SERVICE_SECRET: "shared",
    LIVEKIT_API_SECRET: "secret",
    ANTHROPIC_API_KEY: "from-env",
    CLAUDECODE: "1",
    CLAUDE_CODE_ENTRYPOINT: "cli",
    CLAUDE_CODE_OAUTH_TOKEN: "from-env",
  };

  it("keeps our secrets and any key of ours away from the local sign-in", () => {
    const passed = buildClaudeEnv({
      env,
      login: { kind: "local" },
      dataDir: "/data",
    });
    expect(passed).toEqual({
      PATH: "/bin",
      HOME: "/home/agent",
      ENABLE_CLAUDEAI_MCP_SERVERS: "false",
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
      CLAUDE_AGENT_SDK_CLIENT_APP: "specify-voice-agent",
    });
  });

  it("gives Claude the chosen key, with its sessions in the data folder", () => {
    const passed = buildClaudeEnv({
      env,
      login: { kind: "api-key", apiKey: "chosen" },
      dataDir: "/data",
    });
    expect(passed).toMatchObject({
      ANTHROPIC_API_KEY: "chosen",
      CLAUDE_CONFIG_DIR: "/data/claude",
    });
    expect(passed).not.toHaveProperty("CLAUDE_CODE_OAUTH_TOKEN");
  });
});

describe("chooseClaudeLogin", () => {
  const everything = {
    organizationKey: "organization",
    claudeSubscription: true,
    serverKey: "server",
    canUseLocalLogin: true,
  };

  it("prefers the Organization's own key", () => {
    expect(chooseClaudeLogin(everything)).toEqual({
      kind: "api-key",
      apiKey: "organization",
    });
  });

  it("uses the subscription before the server's key, as the dashboard shows", () => {
    expect(chooseClaudeLogin({ ...everything, organizationKey: null })).toEqual(
      { kind: "local" },
    );
  });

  it("falls back to the server's key once the subscription is removed", () => {
    expect(
      chooseClaudeLogin({
        ...everything,
        organizationKey: null,
        claudeSubscription: false,
      }),
    ).toEqual({ kind: "server-key", apiKey: "server" });
  });

  it("never uses the subscription on a production server", () => {
    expect(
      chooseClaudeLogin({
        ...everything,
        organizationKey: null,
        canUseLocalLogin: false,
      }),
    ).toEqual({ kind: "server-key", apiKey: "server" });
    expect(
      chooseClaudeLogin({
        organizationKey: null,
        claudeSubscription: true,
        serverKey: undefined,
        canUseLocalLogin: false,
      }),
    ).toBeNull();
  });

  it("has nothing to sign in with when the dashboard and this machine disagree", () => {
    expect(
      chooseClaudeLogin({
        organizationKey: null,
        claudeSubscription: false,
        serverKey: undefined,
        canUseLocalLogin: true,
      }),
    ).toBeNull();
  });
});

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
  it("prefers the Organization's own key", () => {
    expect(
      chooseClaudeLogin({
        organizationKey: "organization",
        serverKey: "server",
        canUseLocalLogin: true,
      }),
    ).toEqual({ kind: "api-key", apiKey: "organization" });
  });

  it("falls back to the server's key", () => {
    expect(
      chooseClaudeLogin({
        organizationKey: null,
        serverKey: "server",
        canUseLocalLogin: false,
      }),
    ).toEqual({ kind: "api-key", apiKey: "server" });
  });

  it("uses the local sign-in only where it may", () => {
    const noKey = { organizationKey: null, serverKey: undefined };
    expect(chooseClaudeLogin({ ...noKey, canUseLocalLogin: true })).toEqual({
      kind: "local",
    });
    expect(chooseClaudeLogin({ ...noKey, canUseLocalLogin: false })).toBeNull();
  });
});

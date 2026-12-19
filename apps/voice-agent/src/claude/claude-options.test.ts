import { describe, expect, it } from "vitest";

import { assertOnlyPageTools, buildClaudeEnv } from "./claude-options.js";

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
    ANTHROPIC_API_KEY: "key",
    CLAUDECODE: "1",
    CLAUDE_CODE_ENTRYPOINT: "cli",
    CLAUDE_CODE_OAUTH_TOKEN: "from-env",
  };

  it("keeps our secrets and an API key away from Claude", () => {
    const passed = buildClaudeEnv({ env, token: null, dataDir: "/data" });
    expect(passed).toEqual({
      PATH: "/bin",
      HOME: "/home/agent",
      ENABLE_CLAUDEAI_MCP_SERVERS: "false",
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
      CLAUDE_AGENT_SDK_CLIENT_APP: "specify-voice-agent",
    });
  });

  it("keeps a token's sessions in the data folder", () => {
    const passed = buildClaudeEnv({ env, token: "stored", dataDir: "/data" });
    expect(passed).toMatchObject({
      CLAUDE_CODE_OAUTH_TOKEN: "stored",
      CLAUDE_CONFIG_DIR: "/data/claude",
    });
  });
});

import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { createServer } from "node:http";
import { EFFORT_LEVELS } from "@workspace/voice-protocol";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  isSignedIn,
  keepOffered,
  listApiModels,
  offerClaudeCodeModels,
} from "./claude-models.js";

describe("keepOffered", () => {
  const offer = {
    model: "claude-opus-5-5",
    offeredModels: ["claude-opus-5-5", "claude-haiku-5-5"],
  };

  it("answers with what the User chose", () => {
    expect(keepOffered("claude-haiku-5-5", offer)).toBe("claude-haiku-5-5");
  });

  it.each([undefined, "", "claude-fable-5-2", "opus"])(
    "answers with the dashboard's model to %j",
    (chosen) => {
      expect(keepOffered(chosen, offer)).toBe("claude-opus-5-5");
    },
  );
});

describe("listApiModels", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("asks the Claude API with the key of this server", async () => {
    const asked: IncomingMessage[] = [];
    const yes = { supported: true };
    const effort = Object.fromEntries(
      EFFORT_LEVELS.map((level) => [level, yes]),
    );
    const server = createServer((request, response) => {
      asked.push(request);
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          data: [
            {
              type: "model",
              id: "claude-opus-5-6",
              display_name: "Claude Opus 5.6",
              lifecycle: "active",
              capabilities: { effort: { ...yes, ...effort } },
            },
            {
              type: "model",
              id: "claude-old-1",
              display_name: "Claude Old 1",
              lifecycle: "active",
              capabilities: null,
            },
          ],
          has_more: false,
          first_id: "claude-opus-5-6",
          last_id: "claude-old-1",
        }),
      );
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    vi.stubEnv("ANTHROPIC_BASE_URL", `http://127.0.0.1:${port}`);

    expect(await listApiModels("sk-ant-server")).toEqual([
      { id: "claude-opus-5-6", name: "Opus 5.6" },
    ]);
    server.close();
    expect(asked[0]?.url).toBe("/v1/models?limit=1000");
    expect(JSON.stringify(asked[0]?.headers)).toContain("sk-ant-server");
  });
});

describe("the list of Claude Code", () => {
  const all = [...EFFORT_LEVELS];

  it("names each model once, by what its alias stands for", () => {
    const models = [
      {
        value: "default",
        resolvedModel: "claude-opus-5-5",
        supportedEffortLevels: all,
      },
      {
        value: "opus",
        resolvedModel: "claude-opus-5-5",
        supportedEffortLevels: all,
      },
      { value: "claude-fable-5-2", supportedEffortLevels: all },
    ];
    expect(offerClaudeCodeModels(models)).toEqual([
      { id: "claude-opus-5-5", name: "Opus 5.5" },
      { id: "claude-fable-5-2", name: "Fable 5.2" },
    ]);
  });

  it("leaves out what cannot run at every effort, or has no id", () => {
    expect(
      offerClaudeCodeModels([
        { value: "claude-haiku-4-5" },
        { value: "claude-old-1", supportedEffortLevels: ["low", "high"] },
        { value: "opusplan", supportedEffortLevels: all },
      ]),
    ).toEqual([]);
  });

  it.each([
    // As Claude Code 2.1 says them.
    [{ tokenSource: "none", apiProvider: "firstParty" as const }, false],
    [{ subscriptionType: "Claude Max" }, true],
    [{ tokenSource: "CLAUDE_CODE_OAUTH_TOKEN" }, true],
    [{ tokenSource: "none", apiKeySource: "ANTHROPIC_API_KEY" }, true],
  ])("reads %j as signed in: %s", (account, expected) => {
    expect(isSignedIn(account)).toBe(expected);
  });
});

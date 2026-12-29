import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const claude = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@anthropic-ai/claude-agent-sdk", async (original) => ({
  ...(await original<object>()),
  query: claude.query,
}));

import { ClaudeBrain } from "./claude-brain.js";

const HISTORY = [
  { role: "user", text: "Make the header green." },
  { role: "assistant", text: "Which green?" },
] as const;
const GONE = "a-session-that-is-gone";

type Message = { message: { content: string } };
type QueryInput = {
  prompt: AsyncIterable<Message>;
  options: { resume?: string };
};

const dataDir = mkdtempSync(path.join(tmpdir(), "claude-brain-"));
/** What Claude was told, by the session it was told in. */
const heard: string[] = [];

/** Claude Code, as far as a turn needs it. */
function runClaude({ prompt, options }: QueryInput) {
  async function* answer() {
    for await (const { message } of prompt) {
      heard.push(message.content);
      yield {
        type: "result",
        modelUsage: {},
        total_cost_usd: 0,
        is_error: false,
      };
    }
  }
  const usage = { session: { model_usage: {}, total_cost_usd: 0 } };
  return Object.assign(answer(), {
    initializationResult: () =>
      options.resume === GONE
        ? Promise.reject(new Error("No conversation found."))
        : Promise.resolve({}),
    usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: () =>
      Promise.resolve(usage),
    close: () => undefined,
  });
}

async function talk(resume: string | null) {
  heard.length = 0;
  claude.query.mockImplementation(runClaude);
  const brain = new ClaudeBrain({
    role: "consultant",
    model: "claude-opus-5-5",
    effort: "low",
    systemPrompt: "You are the assistant.",
    tools: [],
    history: [...HISTORY],
    resume,
    env: {},
    dataDir,
    onSessionId: () => undefined,
    onUsage: () => undefined,
    onLog: () => undefined,
  });
  for (const text of ["The dark one.", "Yes."]) {
    const { kind } = await brain.ask({
      model: "claude-opus-5-5",
      prompt: () => text,
      signal: new AbortController().signal,
      onText: () => undefined,
      onToolStart: () => undefined,
    });
    expect(kind).toBe("answered");
  }
  return heard;
}

afterEach(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

describe("ClaudeBrain", () => {
  it.each([
    ["starts afresh", null],
    ["lost its session", GONE],
  ])("tells Claude once what was said before when it %s", async (_, resume) => {
    const [first, second] = await talk(resume);
    expect(first).toContain("They: Make the header green.");
    expect(first).toMatch(/The dark one\.$/);
    expect(second).toBe("Yes.");
  });

  it("does not repeat to a resumed session what that remembers", async () => {
    expect(await talk("a-session")).toEqual(["The dark one.", "Yes."]);
  });
});

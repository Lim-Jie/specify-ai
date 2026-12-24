import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import { describe, expect, it } from "vitest";

import type { TurnText } from "./turn-text.js";
import { readStreamEvent, readWholeMessage } from "./turn-text.js";

type Event = Parameters<typeof readStreamEvent>[1];
type Block = SDKAssistantMessage["message"]["content"][number];

function setUp() {
  const said: string[] = [];
  let toolStarts = 0;
  const turn: TurnText = {
    onText: (text) => said.push(text),
    onToolStart: () => {
      toolStarts += 1;
    },
    startedAt: Date.now(),
    firstTextMs: null,
    streamed: new Set(),
  };
  return { turn, said, toolStarts: () => toolStarts };
}

const start = (id: string) =>
  ({ type: "message_start", message: { id } }) as Event;
const textStart = () =>
  ({
    type: "content_block_start",
    index: 0,
    content_block: { type: "text", text: "" },
  }) as Event;
const delta = (text: string) =>
  ({
    type: "content_block_delta",
    index: 0,
    delta: { type: "text_delta", text },
  }) as Event;

function whole(
  id: string,
  content: Block[],
  more: Partial<SDKAssistantMessage> = {},
  model = "claude-sonnet-5-5",
) {
  return {
    type: "assistant",
    message: { id, model, content },
    parent_tool_use_id: null,
    ...more,
  } as SDKAssistantMessage;
}

const text = (words: string) => ({ type: "text", text: words }) as Block;
const toolUse = () =>
  ({ type: "tool_use", id: "t1", name: "mcp__page__read", input: {} }) as Block;

describe("readWholeMessage", () => {
  it("says nothing again of a message that was streamed", () => {
    const { turn, said } = setUp();
    for (const event of [start("m1"), textStart(), delta("Hi"), delta(".")]) {
      readStreamEvent(turn, event);
    }
    readWholeMessage(turn, whole("m1", [text("Hi.")]));
    expect(said).toEqual(["Hi", "."]);
  });

  it("says the answer Claude Code asked for again without streaming", () => {
    const { turn, said } = setUp();
    for (const event of [start("m1"), textStart(), delta("The but")]) {
      readStreamEvent(turn, event);
    }
    readWholeMessage(turn, whole("m2", [text("The button is green now.")]));
    expect(said).toEqual(["The but", " ", "The button is green now."]);
    expect(turn.firstTextMs).not.toBeNull();
  });

  it("starts a tool call of a whole answer as a streamed one does", () => {
    const { turn, said, toolStarts } = setUp();
    readWholeMessage(turn, whole("m1", [text("Let me look."), toolUse()]));
    expect(said).toEqual(["Let me look."]);
    expect(toolStarts()).toBe(1);
  });

  it("leaves out what Claude Code or a subagent wrote", () => {
    const { turn, said } = setUp();
    readWholeMessage(
      turn,
      whole("m1", [text("No response requested.")], {}, "<synthetic>"),
    );
    readWholeMessage(
      turn,
      whole("m2", [text("Found it.")], { parent_tool_use_id: "t1" }),
    );
    expect(said).toEqual([]);
  });
});

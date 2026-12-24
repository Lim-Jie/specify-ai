import type {
  SDKAssistantMessage,
  SDKMessage,
} from "@anthropic-ai/claude-agent-sdk";

/** What Claude Code calls a message it wrote itself, not Claude. */
const SYNTHETIC_MODEL = "<synthetic>";

type StreamEvent = Extract<SDKMessage, { type: "stream_event" }>["event"];

/** Where a turn's words go, as Claude says them. */
export type TurnText = {
  onText: (text: string) => void;
  /** Claude stopped talking to use a tool. */
  onToolStart: () => void;
  startedAt: number;
  firstTextMs: number | null;
  /** The messages whose words came as stream events, by id. */
  streamed: Set<string>;
};

export function readStreamEvent(turn: TurnText, event: StreamEvent) {
  if (event.type === "message_start") {
    turn.streamed.add(event.message.id);
    return;
  }
  if (event.type === "content_block_start") {
    if (event.content_block.type === "tool_use") turn.onToolStart();
    if (event.content_block.type === "text") startText(turn);
    return;
  }
  if (event.type !== "content_block_delta") return;
  if (event.delta.type !== "text_delta") return;
  turn.firstTextMs ??= Date.now() - turn.startedAt;
  turn.onText(event.delta.text);
}

/**
 * When a stream breaks off early, Claude Code asks again without streaming, and
 * that answer comes whole with no stream event. Each message streamed is also
 * sent whole, once its words have all been said.
 */
export function readWholeMessage(turn: TurnText, message: SDKAssistantMessage) {
  const { id, model, content } = message.message;
  if (turn.streamed.has(id) || model === SYNTHETIC_MODEL) return;
  // A subagent's words are its report to Claude, not to the User.
  if (message.parent_tool_use_id !== null) return;
  for (const block of content) {
    if (block.type === "tool_use") turn.onToolStart();
    if (block.type !== "text") continue;
    startText(turn);
    turn.firstTextMs ??= Date.now() - turn.startedAt;
    turn.onText(block.text);
  }
}

/** Text after a tool call is a new sentence. */
function startText(turn: TurnText) {
  if (turn.firstTextMs !== null) turn.onText(" ");
}

/** The name the voice agent registers under; sessions dispatch it explicitly. */
export const AGENT_NAME = "specify-assistant";

/** `window.name` of the assistant's own copy of the site. Nothing mounts in it. */
export const AI_VIEW_WINDOW_NAME = "specify-ai-view";

/** LiveKit refuses an RPC payload above 15 KiB, so ours stay under 14 KiB. */
export const MAX_RPC_PAYLOAD_BYTES = 14 * 1024;

/** How long the agent waits for a User who reloads or changes page. */
export const USER_ABSENCE_TIMEOUT_MS = 90_000;

/** Topics LiveKit Agents uses for typed messages and live transcripts. */
export const CHAT_TOPIC = "lk.chat";
export const TRANSCRIPTION_TOPIC = "lk.transcription";
/** Participant attribute holding the agent's state. */
export const AGENT_STATE_ATTRIBUTE = "lk.agent.state";
/** Participant attribute: "true" while the Developer works on a change. */
export const DEVELOPER_BUSY_ATTRIBUTE = "specify.developer.busy";
/** The User's participant attribute: the model they chose. */
export const MODEL_ATTRIBUTE = "specify.model";
/** The agent's participant attribute: an `AnswerTime` as JSON, after each answer. */
export const ANSWER_TIME_ATTRIBUTE = "specify.answer_time";
/** The agent's participant attribute: "true" while it runs on a ChatGPT plan. */
export const CHATGPT_PLAN_ATTRIBUTE = "specify.chatgpt_plan";

export function roomNameFor(conversationId: string) {
  return `voice-${conversationId}`;
}

/** The same identity on every connection, so a reload takes its place back. */
export function userIdentityFor(conversationId: string) {
  return `user-${conversationId}`;
}

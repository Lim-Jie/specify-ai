import { joinSpeech } from "@workspace/voice-protocol";

import type { TranscriptLine } from "../session-store.js";

/**
 * Pieces of one speaker this near to each other belong to one message. The
 * assistant is silent for a while in the middle of an answer, when it works.
 */
const SAME_MESSAGE_WITHIN_MS = { user: 10_000, assistant: 60_000 };

export type Message = {
  /** Of its first piece, so it stays the same while the message grows. */
  id: string;
  role: TranscriptLine["role"];
  text: string;
  at?: number;
  live: boolean;
};

/** The conversation as messages: pieces that follow closely become one. */
export function toMessages(lines: readonly TranscriptLine[]) {
  const messages: (Message & { pieces: string[]; until?: number })[] = [];
  for (const { id, role, text, at, until = at, live = false } of lines) {
    const previous = messages.at(-1);
    const isSame =
      previous?.role === role &&
      role !== "note" &&
      at !== undefined &&
      previous.until !== undefined &&
      at - previous.until < SAME_MESSAGE_WITHIN_MS[role];
    if (isSame) {
      // Cut off at its first words, it began the same answer again.
      const isRestart =
        role === "assistant" && text.startsWith(previous.pieces.at(-1) ?? "");
      if (isRestart) previous.pieces.pop();
      previous.pieces.push(text);
      previous.until = until;
      previous.live = live;
    } else {
      messages.push({ id, role, text: "", at, until, live, pieces: [text] });
    }
  }
  return messages.map(
    ({ id, role, at, live, pieces }): Message => ({
      id,
      role,
      at,
      live,
      text: role === "user" ? joinSpeech(...pieces) : pieces.join(" ").trim(),
    }),
  );
}

// What survives a full page load, so the conversation goes on by itself.

import { redactPageUrl } from "@workspace/widget-core";

const STORAGE_KEY = "specify_assistant";
const MAX_KEPT_LINES = 300;

export type TranscriptLine = {
  id: string;
  role: "user" | "assistant" | "note";
  text: string;
  /** Still being said: the words may change. */
  live?: boolean;
  /** Typed, and the assistant does not have it yet. */
  unsent?: boolean;
  /** When its first and its latest words came, in epoch milliseconds. */
  at?: number;
  until?: number;
};

export type StoredSession = {
  projectId: string;
  conversationId: string;
  open: boolean;
  muted: boolean;
  /** Whether the Spectator view was open. */
  watching?: boolean;
  /** Whether the microphone's shortcut was shown, which is done once. */
  hinted?: boolean;
  /** The change that waits for a yes, which is gone with the page. */
  draftId?: string;
  /**
   * The page the assistant was on, null before its view has loaded. One with a
   * secret in its address is not kept: the view opens on the User's page again.
   */
  aiUrl: string | null;
  lines: TranscriptLine[];
};

function isStoredSession(value: unknown): value is StoredSession {
  return (
    typeof value === "object" &&
    value !== null &&
    "conversationId" in value &&
    typeof value.conversationId === "string" &&
    "lines" in value &&
    Array.isArray(value.lines)
  );
}

export function readSession(projectId: string): StoredSession | null {
  try {
    const value: unknown = JSON.parse(
      window.sessionStorage.getItem(STORAGE_KEY) ?? "null",
    );
    return isStoredSession(value) && value.projectId === projectId
      ? value
      : null;
  } catch {
    // Storage can be blocked by the browser
    return null;
  }
}

const holdsSecret = (address: string) => redactPageUrl(address) !== address;

export function writeSession(session: StoredSession) {
  const { aiUrl, lines } = session;
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...session,
        aiUrl: aiUrl !== null && holdsSecret(aiUrl) ? null : aiUrl,
        lines: lines.slice(-MAX_KEPT_LINES),
      }),
    );
  } catch {
    // The conversation works without it, until the next page load
  }
}

export function clearSession() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored either
  }
}

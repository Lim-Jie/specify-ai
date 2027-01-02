import type { ConnectionQuality, ConnectionState } from "livekit-client";

/** As LiveKit's server measures it, from what each side sends and receives. */
type Quality = `${ConnectionQuality}`;

/** What the room says about its connection and both sides of it. */
export type RoomConnection = {
  /** LiveKit's own states: only its signal is lost while `signalReconnecting`. */
  state: `${ConnectionState}`;
  own: Quality;
  assistant: Quality;
};

type ConnectionSignals = {
  isOnline: boolean;
  /**
   * `faltering` while the sound may still go through, `dropped` once the room
   * was lost, and `answered` when our own server has answered since then: the
   * User's internet works, so the fault is not there.
   */
  link: "none" | "joined" | "faltering" | "dropped" | "answered";
  own: Quality;
  assistant: Quality;
  isAssistantGone: boolean;
  isRetrying: boolean;
};

export type ConnectionReading = {
  /** How the User's own internet does, never the assistant's. */
  level: "none" | "lost" | "weak" | "fair" | "good";
  text: string;
  /** Nobody hears anybody until this is over. */
  isStopped: boolean;
};

/**
 * How long a reading has to last before it is shown, so that a short dip shows
 * nothing. A break is known at once, and a change of Wi-Fi is over within 2
 * seconds. The rest is a doubt for longer: LiveKit's server measures every 5
 * seconds, so that after 6 a second measurement has agreed, and a signal that
 * LiveKit mends in that time was never missed.
 */
export const BREAK_HOLD_MS = 2000;
export const DOUBT_HOLD_MS = 6000;

const LEVELS = {
  excellent: "good",
  unknown: "good",
  good: "fair",
  poor: "weak",
  // Nothing came from the User for a few seconds, which a microphone without
  // any sound does too. Only the room itself knows that it was lost.
  lost: "weak",
} as const;

const NOTHING_KNOWN: ConnectionReading = {
  level: "none",
  text: "Not connected.",
  isStopped: false,
};

/** Says whose side a problem is on, and only what the signals prove. */
function readConnection({
  isOnline,
  link,
  own,
  assistant,
  isAssistantGone,
  isRetrying,
}: ConnectionSignals): ConnectionReading {
  if (!isOnline) {
    return { level: "lost", text: "You are offline.", isStopped: true };
  }
  if (link === "none") return NOTHING_KNOWN;
  if (link === "answered") {
    return {
      level: "good",
      text: "The assistant is not responding. Your connection is fine.",
      isStopped: true,
    };
  }
  const level = LEVELS[own];
  const isOwnBad = level === "weak";
  if (link === "dropped" || link === "faltering") {
    // Fine until it broke, it can be either side, so it is nobody's.
    const lost = `${isOwnBad ? "Your" : "The"} connection was lost.`;
    return {
      level: "lost",
      text: isRetrying ? `${lost} Reconnecting.` : lost,
      isStopped: true,
    };
  }
  if (isAssistantGone || assistant === "lost") {
    return {
      level,
      text: `The assistant is not responding. Your connection is ${isOwnBad ? "weak" : "fine"}.`,
      isStopped: true,
    };
  }
  return {
    level,
    text:
      assistant === "poor" && !isOwnBad
        ? "The assistant's connection is weak. Yours is fine."
        : `Your connection is ${level}.`,
    isStopped: false,
  };
}

const UNKNOWN: Omit<ConnectionSignals, "isOnline"> = {
  link: "none",
  own: "unknown",
  assistant: "unknown",
  isAssistantGone: false,
  isRetrying: true,
};

/**
 * Turns what the conversation learns anyway into what to show about the
 * connection. It sends nothing to find out.
 */
export function createConnectionMonitor(
  onReading: (reading: ConnectionReading) => void,
) {
  let signals = UNKNOWN;
  let shown = NOTHING_KNOWN;
  let differsSince: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listening = new AbortController();

  function holdFor(next: ConnectionReading, isOnline: boolean) {
    if (shown.level === "none" || next.level === "none") return 0;
    const isDoubt =
      next.level === "weak" ||
      next.level === "fair" ||
      (isOnline && signals.link === "faltering");
    // Out of a break, there is something to go back to at once.
    return isDoubt && !shown.isStopped ? DOUBT_HOLD_MS : BREAK_HOLD_MS;
  }

  function refresh() {
    clearTimeout(timer);
    const isOnline = navigator.onLine;
    const next = readConnection({ ...signals, isOnline });
    if (next.level === shown.level && next.text === shown.text) {
      differsSince = null;
      return;
    }
    const now = performance.now();
    // Not from the latest change: what keeps changing would never be shown.
    differsSince ??= now;
    const wait = differsSince + holdFor(next, isOnline) - now;
    if (wait > 0) {
      timer = setTimeout(refresh, wait);
      return;
    }
    differsSince = null;
    shown = next;
    onReading(next);
  }

  function update(changes: Partial<typeof signals>) {
    signals = { ...signals, ...changes };
    refresh();
  }

  for (const type of ["online", "offline"]) {
    window.addEventListener(type, refresh, { signal: listening.signal });
  }
  onReading(shown);
  refresh();

  return {
    setRoom({ state, own, assistant }: RoomConnection) {
      if (state === "connected") {
        update({ link: "joined", own, assistant });
      } else if (signals.link !== "joined" && signals.link !== "faltering") {
        return;
      } else if (state === "signalReconnecting") {
        update({ link: "faltering" });
      } else {
        // Without a room, the assistant is out of sight and not gone.
        update({ link: "dropped", isAssistantGone: false });
      }
    },
    /** It did not come, or came and left. */
    setAssistantGone(isAssistantGone: boolean) {
      if (signals.link !== "dropped") update({ isAssistantGone });
    },
    /** Whether somebody still tries to get the conversation back. */
    setRetrying(isRetrying: boolean) {
      update({ isRetrying });
    },
    /** Whether our own server answered while there was no room. */
    setAnswered(isAnswered: boolean) {
      if (signals.link === "none") return;
      if (isAnswered) update({ link: "answered" });
      else update({ link: "dropped", isAssistantGone: false });
    },
    /** Without a conversation, nothing is known. */
    reset: () => update(UNKNOWN),
    destroy() {
      clearTimeout(timer);
      listening.abort();
    },
  };
}

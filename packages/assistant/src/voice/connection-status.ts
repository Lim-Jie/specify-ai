import type { ConnectionQuality } from "livekit-client";

/** As LiveKit's server measures it, from what each side sends and receives. */
type Quality = `${ConnectionQuality}`;

/** What the room says about its connection and both sides of it. */
export type RoomConnection = {
  isConnected: boolean;
  own: Quality;
  assistant: Quality;
};

type ConnectionSignals = {
  isOnline: boolean;
  /**
   * `dropped` once the room was lost, and `answered` when our own server has
   * answered since then: the User's internet works, so the fault is not there.
   */
  link: "none" | "joined" | "dropped" | "answered";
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
 * nothing. LiveKit's server measures every 5 seconds: after 6, the next
 * measurement has agreed. A break is known at once, and what LiveKit or a change
 * of Wi-Fi mends by itself is mostly over within 2.
 */
export const MEASURED_HOLD_MS = 6000;
export const BREAK_HOLD_MS = 2000;

const LEVELS = {
  excellent: "good",
  unknown: "good",
  good: "fair",
  poor: "weak",
  lost: "lost",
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
  const isOwnBad = level === "weak" || level === "lost";
  if (link === "dropped" || level === "lost") {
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

function holdFor(shown: ConnectionReading, next: ConnectionReading) {
  if (shown.level === "none" || next.level === "none") return 0;
  const isMeasured = next.level === "weak" || next.level === "fair";
  return isMeasured && !shown.isStopped ? MEASURED_HOLD_MS : BREAK_HOLD_MS;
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

  function refresh() {
    clearTimeout(timer);
    const next = readConnection({ ...signals, isOnline: navigator.onLine });
    if (next.level === shown.level && next.text === shown.text) {
      differsSince = null;
      return;
    }
    const now = performance.now();
    // Not from the latest change: what keeps changing would never be shown.
    differsSince ??= now;
    const wait = differsSince + holdFor(shown, next) - now;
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
    setRoom({ isConnected, own, assistant }: RoomConnection) {
      if (isConnected) {
        update({ link: "joined", own, assistant });
      } else if (signals.link === "joined") {
        // Without a room, the assistant is out of sight and not gone.
        update({ link: "dropped", isAssistantGone: false });
      }
    },
    /** It did not come, or came and left. */
    setAssistantGone(isAssistantGone: boolean) {
      if (signals.link === "dropped") return;
      update({ isAssistantGone });
    },
    /** Whether somebody still tries to get the conversation back. */
    setRetrying(isRetrying: boolean) {
      update({ isRetrying });
    },
    /** Our own server answered while there was no room. */
    setAnswered() {
      if (signals.link !== "none") update({ link: "answered" });
    },
    /** Without a conversation, nothing is known. */
    reset: () => update(UNKNOWN),
    destroy() {
      clearTimeout(timer);
      listening.abort();
    },
  };
}

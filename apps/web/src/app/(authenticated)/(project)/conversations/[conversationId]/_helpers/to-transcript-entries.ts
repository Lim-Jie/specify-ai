type TranscriptMessage = {
  id: string;
  role: string;
  text: string;
  at: Date;
  pageUrl: string | null;
};

type TranscriptMark =
  | { kind: "day"; key: string; at: Date }
  | { kind: "page"; key: string; path: string };

type TranscriptLine<T> =
  | TranscriptMark
  | { kind: "message"; key: string; message: T };

export type ToolLog<T> = {
  kind: "toolLog";
  key: string;
  toolCount: number;
  failedCount: number;
  lines: TranscriptLine<T>[];
};

type TranscriptEntry<T> = TranscriptLine<T> | ToolLog<T>;

/** The day and page the reader was last told of. */
type Place = { day: string | null; path: string | null };

/** How the voice agent words a tool that did not do what was asked. */
const FAILED_TOOL = /^(?:Developer: )?(?:Failed|Refused): /;

/**
 * A transcript with each run of tool entries in a log of its own, and a mark
 * where the Reviewer moves to another page and where a resumed conversation
 * goes past midnight, in the reader's time zone.
 */
export function toTranscriptEntries<T extends TranscriptMessage>(
  messages: T[],
): TranscriptEntry<T>[] {
  const entries: TranscriptEntry<T>[] = [];
  const shown: Place = { day: null, path: null };
  let log: { entry: ToolLog<T>; shown: Place } | null = null;

  for (const message of messages) {
    const line = { kind: "message" as const, key: message.id, message };
    if (message.role !== "tool") {
      log = null;
      entries.push(...takeMarks(message, shown), line);
      continue;
    }

    if (!log) {
      entries.push(...takeMarks(message, shown));
      log = {
        entry: {
          kind: "toolLog",
          key: `log-${message.id}`,
          toolCount: 0,
          failedCount: 0,
          lines: [],
        },
        // Its own: a mark inside a closed log has told the reader nothing.
        shown: { ...shown },
      };
      entries.push(log.entry);
    }
    log.entry.lines.push(...takeMarks(message, log.shown), line);
    log.entry.toolCount += 1;
    if (FAILED_TOOL.test(message.text)) log.entry.failedCount += 1;
  }

  return entries;
}

/** The marks a message needs, which `shown` then counts as told. */
function takeMarks(message: TranscriptMessage, shown: Place): TranscriptMark[] {
  const marks: TranscriptMark[] = [];

  const day = message.at.toDateString();
  if (shown.day !== null && day !== shown.day) {
    marks.push({ kind: "day", key: `day-${message.id}`, at: message.at });
  }
  shown.day = day;

  const path = readPagePath(message.pageUrl);
  if (path !== null && path !== shown.path) {
    marks.push({ kind: "page", key: `page-${message.id}`, path });
    shown.path = path;
  }

  return marks;
}

function readPagePath(pageUrl: string | null): string | null {
  if (!pageUrl) return null;
  try {
    const { pathname, search } = new URL(pageUrl);
    return `${pathname}${search}`;
  } catch {
    return pageUrl;
  }
}

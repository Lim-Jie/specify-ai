type TranscriptMessage = {
  id: string;
  at: Date;
  pageUrl: string | null;
};

type TranscriptEntry<T> =
  | { kind: "day"; key: string; at: Date }
  | { kind: "page"; key: string; path: string }
  | { kind: "message"; key: string; message: T };

/**
 * A transcript with a mark where the Reviewer moves to another page and where
 * a resumed conversation goes past midnight, in the reader's time zone.
 */
export function toTranscriptEntries<T extends TranscriptMessage>(
  messages: T[],
): TranscriptEntry<T>[] {
  const entries: TranscriptEntry<T>[] = [];
  let day: string | null = null;
  let path: string | null = null;

  for (const message of messages) {
    const messageDay = message.at.toDateString();
    if (day !== null && messageDay !== day) {
      entries.push({ kind: "day", key: `day-${message.id}`, at: message.at });
    }
    day = messageDay;

    const messagePath = readPagePath(message.pageUrl);
    if (messagePath !== null && messagePath !== path) {
      entries.push({
        kind: "page",
        key: `page-${message.id}`,
        path: messagePath,
      });
      path = messagePath;
    }

    entries.push({ kind: "message", key: message.id, message });
  }

  return entries;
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

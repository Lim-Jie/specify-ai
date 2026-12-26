import { getStorageObject } from "@/server/storage/objects";

import { parseRecordingFile } from "./parse-recording-file";

// Only the fields every rrweb event carries; the rest is the derivation's to read.
export type RecordingEvent = {
  type: number;
  timestamp: number;
  [field: string]: unknown;
};

// By hand rather than with a schema: a file may hold millions of events, and
// the first wrong one is enough to refuse it.
function isRecordingEvents(content: unknown): content is RecordingEvent[] {
  return Array.isArray(content) && content.every(isRecordingEvent);
}

function isRecordingEvent(item: unknown) {
  const event = item as Partial<RecordingEvent> | null;
  return Number.isFinite(event?.type) && Number.isFinite(event?.timestamp);
}

export type RecordingUnreadableReason =
  | "missing"
  | "not-gzip"
  | "too-large"
  | "invalid-events";

type ReadStorageObject = (object: { key: string }) => Promise<Buffer | null>;

/**
 * The events of a stored Recording file, with the secrets of its site's
 * addresses hidden. Never throws: every failure is an `unreadable` result, so a
 * damaged file never fails the Feedback it belongs to.
 */
export async function getRecordingEvents(
  recording: { key: string },
  readStorageObject: ReadStorageObject = getStorageObject,
): Promise<
  | { readable: true; events: RecordingEvent[] }
  | { readable: false; reason: RecordingUnreadableReason }
> {
  let file: Buffer | null;
  try {
    file = await readStorageObject(recording);
  } catch (error) {
    console.error(`Failed to read Recording (key=${recording.key}):`, error);
    return { readable: false, reason: "missing" };
  }
  if (!file) return { readable: false, reason: "missing" };

  const contents = await parseRecordingFile(file);
  if (!contents.parsed) return { readable: false, reason: contents.reason };

  if (!isRecordingEvents(contents.content)) {
    return { readable: false, reason: "invalid-events" };
  }
  return { readable: true, events: contents.content };
}

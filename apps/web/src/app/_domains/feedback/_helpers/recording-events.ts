// Only the fields every rrweb event carries; the rest is its reader's to read.
export type RecordingEvent = {
  type: number;
  timestamp: number;
  [field: string]: unknown;
};

/**
 * Whether the content of a Recording file is its events. By hand rather than
 * with a schema: a file holds many, and the first wrong one settles it.
 */
export function isRecordingEvents(
  content: unknown,
): content is RecordingEvent[] {
  return Array.isArray(content) && content.every(isRecordingEvent);
}

function isRecordingEvent(item: unknown) {
  const event = item as Partial<RecordingEvent> | null;
  return Number.isFinite(event?.type) && Number.isFinite(event?.timestamp);
}

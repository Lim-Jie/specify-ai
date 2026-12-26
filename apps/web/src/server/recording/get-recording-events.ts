import { getStorageObject } from "@/server/storage/objects";
import { z } from "zod";

import { parseRecordingFile } from "./parse-recording-file";

// Only the fields every rrweb event carries; the rest is the derivation's to read.
const RecordingEventsSchema = z.array(
  z.looseObject({ type: z.number(), timestamp: z.number() }),
);

export type RecordingEvent = z.infer<typeof RecordingEventsSchema>[number];

export type RecordingUnreadableReason =
  | "missing"
  | "not-gzip"
  | "too-large"
  | "invalid-events";

type ReadStorageObject = (object: { key: string }) => Promise<Buffer | null>;

/**
 * The events of a stored Recording file, with the secrets of its pages'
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

  const events = RecordingEventsSchema.safeParse(contents.content);
  if (!events.success) return { readable: false, reason: "invalid-events" };
  return { readable: true, events: events.data };
}

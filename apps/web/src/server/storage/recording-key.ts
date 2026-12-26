import { randomUUID } from "node:crypto";

const RECORDINGS_FOLDER = "feedback-recordings/";

/** The key of a new Recording, under a folder per Project. */
export function createRecordingKey(projectId: string) {
  return `${RECORDINGS_FOLDER}${projectId}/${randomUUID()}.gz`;
}

export function isRecordingKey(key: string) {
  return key.startsWith(RECORDINGS_FOLDER);
}

import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { parseRecordingFile } from "./parse-recording-file";

const gzipAsync = promisify(gzip);

/**
 * A Recording file as it may be stored or handed out: the secrets of its pages'
 * addresses are hidden. The file itself, byte for byte, when it holds none.
 */
export async function hideRecordingSecrets<T extends Buffer>(
  file: T,
  pageUrl?: string,
) {
  const recording = await parseRecordingFile(file, pageUrl);
  if (!recording.parsed) {
    // No reader opens a file past the bound, so what it holds cannot be checked
    // and nothing is lost without it. The others are not a Recording at all.
    return recording.reason === "too-large" ? Buffer.alloc(0) : file;
  }
  if (!recording.hadSecrets) return file;
  return gzipAsync(JSON.stringify(recording.content));
}

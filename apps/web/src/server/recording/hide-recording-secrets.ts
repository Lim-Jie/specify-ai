import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { parseRecordingFile } from "./parse-recording-file";

const gzipAsync = promisify(gzip);

/**
 * A Recording file as it may be stored or handed out: the secrets of its site's
 * addresses are hidden. The file itself, byte for byte, when it holds none, and
 * empty when it cannot be read.
 */
export async function hideRecordingSecrets<T extends Buffer>(
  file: T,
  pageUrl?: string,
) {
  const recording = await parseRecordingFile(file, pageUrl);
  // Nobody can tell what a file holds that cannot be read, nor can it be played.
  if (!recording.parsed) return Buffer.alloc(0);
  if (!recording.hadSecrets) return file;
  try {
    return await gzipAsync(JSON.stringify(recording.content));
  } catch {
    // It nests until the stack ends, which no player gets through either.
    return Buffer.alloc(0);
  }
}

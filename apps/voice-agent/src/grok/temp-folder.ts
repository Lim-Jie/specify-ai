import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const PREFIX = "specify-grok-";
/** Holds the id of the process that made the folder. */
const OWNER_FILE = "owner.pid";

/** A folder for as long as this process runs. */
export function makeTempFolder() {
  // The program refuses to start its sandbox in a folder behind a link.
  const folder = realpathSync(mkdtempSync(path.join(tmpdir(), PREFIX)));
  writeFileSync(path.join(folder, OWNER_FILE), String(process.pid));
  return folder;
}

/** A process that was killed could not remove its own, and a talk is in it. */
export function removeLeftFolders() {
  for (const name of readdirSync(tmpdir())) {
    if (!name.startsWith(PREFIX)) continue;
    const folder = path.join(tmpdir(), name);
    try {
      if (isLeft(folder)) rmSync(folder, { recursive: true, force: true });
    } catch {
      // Not ours to remove: other people's programs may use this place too.
    }
  }
}

function isLeft(folder: string) {
  try {
    const owner = readFileSync(path.join(folder, OWNER_FILE), "utf8");
    process.kill(Number(owner), 0);
    return false;
  } catch (error) {
    // No such process. Nothing else that goes wrong says that.
    return error instanceof Error && "code" in error && error.code === "ESRCH";
  }
}

import { chmodSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { GrokFault } from "./fake-grok.js";
import { stampOf } from "../src/grok/grok-program.js";

const FAKE = fileURLToPath(new URL("./fake-grok.ts", import.meta.url));

/** A program that starts the fake, as `findGrok` would describe it. */
export function writeFakeGrok(folder: string, faults: GrokFault[] = []) {
  const file = path.join(folder, `grok-${faults.join("-") || "sound"}`);
  writeFileSync(
    file,
    `#!/bin/sh\nexec '${process.execPath}' --experimental-strip-types --no-warnings '${FAKE}' '${faults.join(",")}'\n`,
  );
  chmodSync(file, 0o755);
  return { path: file, stamp: stampOf(file) };
}

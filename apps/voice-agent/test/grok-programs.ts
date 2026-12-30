import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { GrokFault } from "./fake-grok.js";
import { stampOf } from "../src/grok/grok-program.js";
import { standInSignIn } from "../src/grok/stand-in-xai.js";
import { writeFakeGrok } from "./write-fake-grok.js";

// Set by hand, never in CI: the program is not a part of this repository.
const env: NodeJS.ProcessEnv = process.env;

/**
 * What the tests run against: the fake always, and xAI's own program as well
 * when `GROK_TEST_PROGRAM` holds its path. Neither gets a real sign-in.
 */
export function grokPrograms() {
  const folder = realpathSync(mkdtempSync(path.join(tmpdir(), "grok-test-")));
  const signInFile = path.join(folder, "auth.json");
  writeFileSync(signInFile, standInSignIn(), { mode: 0o600 });
  const real = env.GROK_TEST_PROGRAM;
  return {
    signInFile,
    programs: [
      { kind: "the fake program", program: writeFakeGrok(folder) },
      ...(real
        ? [
            {
              kind: "the real program",
              program: { path: real, stamp: stampOf(real) },
            },
          ]
        : []),
    ],
    faulty: (fault: GrokFault) => writeFakeGrok(folder, [fault]),
    remove: () => {
      rmSync(folder, { recursive: true });
    },
  };
}

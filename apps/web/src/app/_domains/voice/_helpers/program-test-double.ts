import type { Mock } from "vitest";

type Done = (error: Error | null, stdout: string) => void;

/**
 * What the programs of this computer print when they are asked who is signed in,
 * in place of `execFile`. Without an output, the program is missing.
 *
 * Test-only module: nothing under `src/` imports it at runtime.
 */
export function programPrints(execFile: Mock, output: string | null) {
  execFile.mockImplementation(
    (_file: string, _args: string[], _options: object, done: Done) => {
      done(output === null ? new Error("ENOENT") : null, output ?? "");
    },
  );
}

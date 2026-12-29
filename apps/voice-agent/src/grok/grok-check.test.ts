import { appendFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";

import type { GrokSettings } from "./grok-settings.js";
import { grokPrograms } from "../../test/grok-programs.js";
import { assertHeld, checkGrok } from "./grok-check.js";
import { stampOf } from "./grok-program.js";
import { HELD } from "./grok-settings.js";

const { programs, faulty, remove } = grokPrograms();
afterAll(remove);

const without = (setting: string): GrokSettings => ({
  ...HELD,
  config: HELD.config.replace(setting, ""),
});

describe.each(programs)("checkGrok with $kind", ({ kind, program }) => {
  it("passes when only the page tools can be used", async () => {
    await expect(checkGrok(program)).resolves.toBeUndefined();
  });

  it("sees that the program has its own tools without our profile", async () => {
    await expect(
      checkGrok(program, { ...HELD, agentProfile: null }),
    ).rejects.toThrow("run_terminal_command");
  });

  // The fake obeys no config, so these show that each rule is needed.
  it.runIf(kind === "the real program").each([
    ['"Read", ', "Grok gave its model a file of this computer."],
    ["backend_tools = false\n", "x_search"],
  ])("fails without %j", async (setting, reason) => {
    await expect(checkGrok(program, without(setting))).rejects.toThrow(reason);
  });
});

describe("checkGrok with a changed program", () => {
  it.each([
    ["hosted_search", "x_search"],
    ["keeps_terminal", "run_terminal_command"],
    ["reads_files", "Grok gave its model a file of this computer."],
    ["loads_connectors", "Grok loads the connectors of its account."],
    ["ends_when_asked", "Grok ended with code 3."],
  ] as const)("refuses one that %s", async (fault, reason) => {
    await expect(checkGrok(faulty(fault))).rejects.toThrow(reason);
  });
});

describe("assertHeld", () => {
  it("checks each build once", async () => {
    const program = faulty("reads_files");
    const outcome = assertHeld(program);
    expect(assertHeld({ ...program })).toBe(outcome);
    await expect(outcome).rejects.toThrow("a file of this computer");
    expect(assertHeld({ ...program, stamp: "another" })).not.toBe(outcome);
    await expect(
      assertHeld({ ...program, stamp: "another" }),
    ).rejects.toThrow();
  });

  it("refuses, and tries again, when the check could not finish", async () => {
    const broken = faulty("ends_when_asked").path;
    const link = `${broken}-link`;
    symlinkSync(broken, link);
    // What it starts can change, and it stays the same file.
    const file = `${broken}-starter`;
    writeFileSync(file, `#!/bin/sh\nexec '${link}'\n`, { mode: 0o755 });
    const started = { path: file, stamp: stampOf(file) };
    await expect(assertHeld(started)).rejects.toMatchObject({
      name: "UnsafeGrokError",
    });
    rmSync(link);
    symlinkSync(programs[0]?.program.path ?? "", link);
    await expect(assertHeld(started)).resolves.toBeUndefined();
  });

  it("refuses one that was replaced during its check", async () => {
    // Its fault is none that the check looks for.
    const program = faulty("ignores_cancel");
    const outcome = assertHeld(program);
    appendFileSync(program.path, "# Another build.\n");
    await expect(outcome).rejects.toMatchObject({
      name: "UnsafeGrokError",
      cause: new Error("Grok changed during its check."),
    });
    const now = { ...program, stamp: stampOf(program.path) };
    await expect(assertHeld(now)).resolves.toBeUndefined();
  });
});

import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { findGrok, grokSignInFile } from "./grok-program.js";

let folder = "";

beforeEach(() => {
  folder = realpathSync(mkdtempSync(path.join(tmpdir(), "find-grok-")));
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

function install(name: string, content = "program", mode = 0o755) {
  const file = path.join(folder, name);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content, { mode });
  return file;
}

describe("findGrok", () => {
  it("finds the one its own installer made, behind its link", () => {
    const real = install("home/.grok/downloads/grok-1");
    mkdirSync(path.join(folder, "home/.grok/bin"));
    symlinkSync(real, path.join(folder, "home/.grok/bin/grok"));
    install("elsewhere/grok");
    const env = {
      HOME: path.join(folder, "home"),
      PATH: path.join(folder, "elsewhere"),
    };
    expect(findGrok(env)?.path).toBe(real);
  });

  it("looks in the config folder that is set", () => {
    const file = install("config/bin/grok");
    expect(findGrok({ GROK_HOME: path.join(folder, "config") })?.path).toBe(
      file,
    );
  });

  it("looks on the path, but not in a relative folder of it", () => {
    const file = install("bin/grok");
    const PATH = [".", path.join(folder, "bin")].join(path.delimiter);
    expect(findGrok({ HOME: folder, PATH })?.path).toBe(file);
  });

  it("passes over a script, which could start another program", () => {
    install("bin/grok", "#!/usr/bin/env node\n");
    const env = { HOME: folder, PATH: path.join(folder, "bin") };
    expect(findGrok(env)).toBeNull();
  });

  it("finds nothing when it is missing or can't be run", () => {
    const env = { HOME: folder, PATH: path.join(folder, "bin") };
    expect(findGrok(env)).toBeNull();
    install("bin/grok", "program", 0o644);
    expect(findGrok(env)).toBeNull();
  });

  it("gives another stamp once the program was replaced", () => {
    const env = { HOME: folder, PATH: path.join(folder, "bin") };
    install("bin/grok", "one");
    const before = findGrok(env)?.stamp;
    install("bin/grok", "another");
    expect(findGrok(env)?.stamp).not.toBe(before);
  });
});

describe("grokSignInFile", () => {
  it("is where the program keeps it", () => {
    expect(grokSignInFile({ HOME: "/home/a" })).toBe("/home/a/.grok/auth.json");
    expect(grokSignInFile({ GROK_HOME: "/b" })).toBe("/b/auth.json");
    expect(grokSignInFile({ GROK_AUTH_PATH: "/c/d.json" })).toBe("/c/d.json");
  });
});

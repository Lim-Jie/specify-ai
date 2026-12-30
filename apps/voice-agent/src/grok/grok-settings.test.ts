import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createGrokFolder, HELD } from "./grok-settings.js";

type Folder = ReturnType<typeof createGrokFolder>;

let folder: Folder;

beforeEach(() => {
  folder = createGrokFolder({
    settings: HELD,
    signInFile: '/home/a "b"/auth.json',
    titleUrl: "http://127.0.0.1:1/refused",
  });
});

afterEach(() => {
  folder.remove();
});

describe("createGrokFolder", () => {
  it("hands on none of our own keys", () => {
    const env = folder.env({
      PATH: "/secret/bin",
      HOME: "/home/a",
      LIVEKIT_API_SECRET: "secret",
      VOICE_SERVICE_SECRET: "secret",
      ANTHROPIC_API_KEY: "secret",
      XAI_API_KEY: "secret",
      GROK_FOLDER_TRUST: "0",
      HTTPS_PROXY: "http://proxy:1",
    });
    expect(Object.values(env).join()).not.toContain("secret");
    expect(env).not.toHaveProperty("GROK_FOLDER_TRUST");
    expect(env.HTTPS_PROXY).toBe("http://proxy:1");
    expect(env.HOME).not.toBe("/home/a");
  });

  it("reaches our page server past any proxy", () => {
    expect(folder.env({ NO_PROXY: "example.com" }).NO_PROXY).toBe(
      "example.com,127.0.0.1,localhost",
    );
  });

  it("opens the folder of the sign-in, however it is named", () => {
    const home = folder.env({}).GROK_HOME ?? "";
    const sandbox = readFileSync(path.join(home, "sandbox.toml"), "utf8");
    expect(sandbox).toContain('read_write = ["/home/a \\"b\\""]');
  });

  it("leaves nothing behind", () => {
    folder.remove();
    expect(existsSync(folder.work)).toBe(false);
  });
});

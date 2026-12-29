import { EventEmitter } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const spawn = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ spawn }));

import { getGrokSignIn } from "./get-grok-sign-in";

let folder = "";
const env = () => ({
  HOME: folder,
  PATH: "",
  VOICE_SERVICE_SECRET: "a-secret-of-ours",
});

beforeEach(() => {
  folder = realpathSync(mkdtempSync(path.join(tmpdir(), "grok-sign-in-")));
  // A local instance, as `pnpm dev:all` runs it.
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
});

afterEach(() => {
  rmSync(folder, { recursive: true });
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

function install({ content = "the program", signedInOnce = true } = {}) {
  mkdirSync(path.join(folder, ".grok/bin"), { recursive: true });
  writeFileSync(path.join(folder, ".grok/bin/grok"), content, { mode: 0o755 });
  if (signedInOnce) writeFileSync(path.join(folder, ".grok/auth.json"), "{}");
}

/** The program as it answers, or as it ends when it has no answer. */
function programAnswers(answers: Record<string, unknown[]>) {
  const child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
  });
  child.stdin.on("data", (line: Buffer) => {
    const { id, method } = JSON.parse(line.toString()) as {
      id: number;
      method: string;
    };
    const result = answers[method]?.shift();
    // A program answers later, never while it is still being written to.
    setImmediate(() => {
      if (result === undefined) child.stdout.end();
      else {
        const answer = JSON.stringify({ jsonrpc: "2.0", id, result });
        child.stdout.write(`Not a message.\n${answer}\n`);
      }
    });
  });
  child.stdin.on("end", () => child.emit("close", 0));
  spawn.mockReturnValue(child);
}

const signedIn = {
  authMethods: [{ id: "xai.api_key" }, { id: "cached_token" }],
};
const account = (tier: string | null) => ({
  _meta: { email: "someone@example.test", subscription_tier: tier },
});

describe("getGrokSignIn", () => {
  it.each([
    ["SuperGrok Heavy", "SuperGrok Heavy"],
    ["x_premium_plus", "X Premium+"],
    ["api_key", null],
  ])(
    "gives the plan %s as %s, and nothing of the account",
    async (tier, plan) => {
      install();
      programAnswers({ initialize: [signedIn], authenticate: [account(tier)] });
      expect(await getGrokSignIn(env())).toEqual({ isSignedIn: true, plan });
    },
  );

  it("waits a moment for the plan, and goes without it after that", async () => {
    install();
    programAnswers({
      initialize: [signedIn],
      authenticate: [account(null), account("supergrok")],
    });
    expect(await getGrokSignIn(env())).toEqual({
      isSignedIn: true,
      plan: "SuperGrok",
    });
    programAnswers({ initialize: [signedIn], authenticate: [{}, {}] });
    expect(await getGrokSignIn(env())).toEqual({
      isSignedIn: true,
      plan: null,
    });
  });

  it("is signed out when the program has no sign-in", async () => {
    install();
    programAnswers({ initialize: [{ authMethods: [{ id: "grok.com" }] }] });
    const signedOut = { isSignedIn: false, plan: null };
    expect(await getGrokSignIn(env())).toEqual(signedOut);
    rmSync(path.join(folder, ".grok/auth.json"));
    spawn.mockClear();
    expect(await getGrokSignIn(env())).toEqual(signedOut);
    expect(spawn).not.toHaveBeenCalled();
  });

  it("has no status without the program, or without its answer", async () => {
    expect(await getGrokSignIn(env())).toBeNull();
    install({ content: "#!/bin/sh\n" });
    expect(await getGrokSignIn(env())).toBeNull();
    expect(spawn).not.toHaveBeenCalled();
    install();
    programAnswers({});
    expect(await getGrokSignIn(env())).toBeNull();
  });

  it("keeps our keys and the owner's settings out, and leaves no folder", async () => {
    install();
    programAnswers({ initialize: [signedIn], authenticate: [account("free")] });
    await getGrokSignIn(env());
    const options = spawn.mock.calls[0]?.[2] as {
      cwd: string;
      env: Record<string, string | undefined>;
    };
    expect(Object.values(options.env)).not.toContain("a-secret-of-ours");
    expect(options.env.GROK_HOME).toBe(options.cwd);
    expect(options.env.GROK_AUTH_PATH).toBe(
      path.join(folder, ".grok/auth.json"),
    );
    await vi.waitFor(() => {
      expect(existsSync(options.cwd)).toBe(false);
    });
  });

  it.each([
    ["in production", "NODE_ENV", "production"],
    ["on a server", "BASE_URL", "https://specify.example.com"],
  ])("does not ask the program %s", async (_where, name, value) => {
    install();
    vi.stubEnv(name, value);
    expect(await getGrokSignIn(env())).toBeNull();
    expect(spawn).not.toHaveBeenCalled();
  });
});

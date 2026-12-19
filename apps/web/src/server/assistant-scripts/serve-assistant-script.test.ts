import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serveAssistantScript } from "./serve-assistant-script";

vi.mock("node:fs/promises", () => ({ readFile: vi.fn() }));

const readFileMock = vi.mocked(readFile);

describe("serveAssistantScript", () => {
  beforeEach(() => {
    readFileMock.mockResolvedValue("console.log(1)");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("serves the built file to any origin", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = await serveAssistantScript(
      "specify.iife.js",
      new Headers(),
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("console.log(1)");
    expect(response.headers.get("content-type")).toBe(
      "text/javascript; charset=utf-8",
    );
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("cache-control")).toContain("max-age=300");
  });

  it("answers 304 to a browser that has the same build", async () => {
    const first = await serveAssistantScript("specify.iife.js", new Headers());
    const etag = first.headers.get("etag") ?? "";

    const again = await serveAssistantScript(
      "specify.iife.js",
      new Headers({ "if-none-match": `W/${etag}` }),
    );
    expect(again.status).toBe(304);

    readFileMock.mockResolvedValue("console.log(2)");
    const rebuilt = await serveAssistantScript(
      "specify.iife.js",
      new Headers({ "if-none-match": etag }),
    );
    expect(rebuilt.status).toBe(200);
  });

  it("says how to build a file that is not there", async () => {
    readFileMock.mockRejectedValue(
      Object.assign(new Error("missing"), { code: "ENOENT" }),
    );

    const response = await serveAssistantScript(
      "specify-voice.iife.js",
      new Headers(),
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toContain(
      "pnpm --filter @specify/assistant build",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});

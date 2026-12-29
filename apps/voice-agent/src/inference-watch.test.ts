import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { createServer } from "node:http";
import {
  AgentServer,
  InferenceRunner,
  initializeLogger,
  ServerOptions,
} from "@livekit/agents";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { watchInference } from "./inference-watch.js";

const GONE = "inference process not running";

describe("watchInference", () => {
  let health: string;
  const server = createServer((_, response) => {
    response.writeHead(health === "OK" ? 200 : 503).end(health);
  });
  const onGone = vi.fn();
  let stop: () => void;
  const watch = () => {
    const { port } = server.address() as AddressInfo;
    return watchInference({
      url: `http://127.0.0.1:${port}/`,
      everyMs: 5,
      onGone,
    });
  };
  /** A few checks rather than a time, which a busy machine would overrun. */
  const checked = async () => {
    for (let checks = 0; checks < 4; checks++) await once(server, "request");
  };

  beforeEach(async () => {
    health = "OK";
    onGone.mockClear();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    stop = watch();
  });

  afterEach(() => {
    stop();
    server.close();
    server.closeAllConnections();
  });

  it("waits while the service is still starting and answers nothing", async () => {
    server.close();
    server.closeAllConnections();
    health = GONE;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(onGone).not.toHaveBeenCalled();
  });

  it("tells when the process died before the first check", async () => {
    stop();
    health = GONE;
    stop = watch();
    await vi.waitFor(() => expect(onGone).toHaveBeenCalledOnce());
  });

  it("tells once when the process is gone", async () => {
    await checked();
    expect(onGone).not.toHaveBeenCalled();
    health = GONE;
    await vi.waitFor(() => expect(onGone).toHaveBeenCalledOnce());
  });

  it("is quiet once stopped", async () => {
    await checked();
    stop();
    health = GONE;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(onGone).not.toHaveBeenCalled();
  });

  it("leaves a lost connection to LiveKit to LiveKit", async () => {
    await checked();
    health = "not connected to livekit";
    await checked();
    expect(onGone).not.toHaveBeenCalled();
  });
});

/** Takes its time to start, as the voice does on a cold machine. */
const SLOW_RUNNER = `export default class {
  initialize() { return new Promise((resolve) => setTimeout(resolve, 500)); }
  async run() {}
  async close() {}
}`;

// The watch ends the service at the first GONE, so a GONE during a normal
// start would restart it for ever.
describe("the health check of LiveKit", () => {
  it("answers nothing until the process has started", async () => {
    const probe = createServer().listen(0, "127.0.0.1");
    await once(probe, "listening");
    const { port } = probe.address() as AddressInfo;
    probe.close();

    initializeLogger({ pretty: false, level: "silent" });
    InferenceRunner.registerRunner(
      "slow",
      `data:text/javascript,${encodeURIComponent(SLOW_RUNNER)}`,
    );
    const service = new AgentServer(
      new ServerOptions({
        agent: "never-loaded.js",
        // Nothing listens here: the test needs no LiveKit.
        wsURL: "ws://127.0.0.1:9",
        apiKey: "key",
        apiSecret: "secret",
        host: "127.0.0.1",
        port,
        maxRetry: 0,
      }),
    );
    const running = service.run().catch(() => undefined);

    const answers: (string | null)[] = [];
    await vi.waitFor(
      async () => {
        const answer = await fetch(`http://127.0.0.1:${port}/`).then(
          (response) => response.text(),
          () => null,
        );
        answers.push(answer);
        expect(answer).not.toBeNull();
      },
      { timeout: 20_000, interval: 20 },
    );
    await service.close();
    await running;

    expect(answers.length).toBeGreaterThan(5);
    expect(answers.at(-1)).toBe("not connected to livekit");
  }, 30_000);
});

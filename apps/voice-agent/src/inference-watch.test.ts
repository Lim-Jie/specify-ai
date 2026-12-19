import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { createServer } from "node:http";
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
  /** A few checks rather than a time, which a busy machine would overrun. */
  const checked = async () => {
    for (let checks = 0; checks < 4; checks++) await once(server, "request");
  };

  beforeEach(async () => {
    health = GONE;
    onGone.mockClear();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    stop = watchInference({
      url: `http://127.0.0.1:${port}/`,
      everyMs: 5,
      onGone,
    });
  });

  afterEach(() => {
    stop();
    server.close();
    server.closeAllConnections();
  });

  it("waits for the first start", async () => {
    await checked();
    expect(onGone).not.toHaveBeenCalled();
  });

  it("tells once when the process is gone", async () => {
    health = "OK";
    await checked();
    expect(onGone).not.toHaveBeenCalled();
    health = GONE;
    await vi.waitFor(() => expect(onGone).toHaveBeenCalledOnce());
  });

  it("is quiet once stopped", async () => {
    health = "OK";
    await checked();
    stop();
    health = GONE;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(onGone).not.toHaveBeenCalled();
  });

  it("leaves a lost connection to LiveKit to LiveKit", async () => {
    health = "OK";
    await checked();
    health = "not connected to livekit";
    await checked();
    expect(onGone).not.toHaveBeenCalled();
  });
});

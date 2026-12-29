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

import { tool } from "@anthropic-ai/claude-agent-sdk";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { openPageEndpoint } from "./page-endpoint.js";

type Endpoint = Awaited<ReturnType<typeof openPageEndpoint>>;

let endpoint: Endpoint;

beforeEach(async () => {
  endpoint = await openPageEndpoint([
    tool("echo", "Says it back.", { words: z.string() }, async ({ words }) => {
      // The second to come is the first to go.
      if (words === "slow") await new Promise((done) => setTimeout(done, 50));
      return { content: [{ type: "text", text: `heard ${words}` }] };
    }),
  ]);
});

afterEach(() => {
  endpoint.close();
});

function post(body: unknown, authorization = `Bearer ${endpoint.token}`) {
  return fetch(endpoint.url, {
    method: "POST",
    headers: { authorization },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const echo = (id: number | string, words: string) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: { name: "echo", arguments: { words } },
});

describe("openPageEndpoint", () => {
  it("lists and runs the page tools", async () => {
    const list = await post({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(await list.json()).toMatchObject({
      id: 1,
      result: { tools: [{ name: "echo" }] },
    });
    const said = await post(echo("a", "hello"));
    expect(await said.json()).toMatchObject({
      id: "a",
      result: { content: [{ text: "heard hello" }] },
    });
  });

  it("keeps apart two requests with the same number", async () => {
    const replies = await Promise.all(
      ["slow", "quick"].map(async (words) => {
        const response = await post(echo(7, words));
        return JSON.stringify(await response.json());
      }),
    );
    expect(replies[0]).toContain("heard slow");
    expect(replies[1]).toContain("heard quick");
  });

  it("runs nothing without the token", async () => {
    expect((await post(echo(1, "hello"), "Bearer wrong")).status).toBe(401);
    expect((await fetch(endpoint.url)).status).toBe(401);
  });

  it("refuses what is not a message", async () => {
    expect((await post("{")).status).toBe(400);
    expect((await post({ id: 1 })).status).toBe(400);
  });

  it("has nothing at the address that refuses", async () => {
    expect((await fetch(endpoint.refusingUrl)).status).toBe(404);
  });
});

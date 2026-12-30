import type { McpSdkServerConfigWithInstance } from "@anthropic-ai/claude-agent-sdk";
import type { IncomingMessage, ServerResponse } from "node:http";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";

import type { Tools } from "../page/page-tools.js";
import { createPageServer } from "../page/page-tools.js";

type Transport = Parameters<
  McpSdkServerConfigWithInstance["instance"]["connect"]
>[0];
type Message = Parameters<Transport["send"]>[0];

const MCP_PATH = "/mcp";

const RequestSchema = z.looseObject({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
});

/**
 * Our page tools as an MCP server, for the program on this computer that is
 * told the token. It knows HTTP or a program to start, and the tools live here.
 */
export async function openPageEndpoint(tools: Tools) {
  const token = randomBytes(32).toString("base64url");
  const waiting = new Map<number, (answer: Message) => void>();
  let lastId = 0;
  const transport: Transport = {
    start: () => Promise.resolve(),
    close: () => Promise.resolve(),
    send: (message) => {
      if ("id" in message && typeof message.id === "number") {
        waiting.get(message.id)?.(message);
      }
      return Promise.resolve();
    },
  };
  const { instance } = createPageServer(tools);
  await instance.connect(transport);

  const answer = async (request: IncomingMessage, response: ServerResponse) => {
    if (request.url !== MCP_PATH) return end(response, 404);
    if (request.headers.authorization !== `Bearer ${token}`) {
      return end(response, 401);
    }
    if (request.method !== "POST") return end(response, 405);
    const { id, ...message } = RequestSchema.parse(
      JSON.parse(await text(request)),
    );
    if (id === undefined) {
      transport.onmessage?.(message);
      return end(response, 202);
    }
    // Two connections of the program may number their requests alike.
    const own = ++lastId;
    const answered = Promise.withResolvers<Message>();
    waiting.set(own, answered.resolve);
    transport.onmessage?.({ ...message, id: own });
    const result = await answered.promise;
    waiting.delete(own);
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify({ ...result, id }));
  };

  const server = createServer((request, response) => {
    answer(request, response).catch(() => {
      end(response, 400);
    });
  });
  // Otherwise it hangs up on a connection just as the program uses it again.
  server.keepAliveTimeout = 0;
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The page tools have no address.");
  }
  const url = `http://127.0.0.1:${address.port}`;
  return {
    url: url + MCP_PATH,
    token,
    /** Anything asked for here is refused. */
    refusingUrl: `${url}/refused`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

function end(response: ServerResponse, status: number) {
  response.statusCode = status;
  response.end();
}

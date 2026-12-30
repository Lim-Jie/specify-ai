import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";

/** The worst model there can be: it may search by itself, on xAI's side. */
const MODEL = {
  id: "stand-in",
  model: "stand-in",
  name: "Stand-in",
  context_window: 200_000,
  api_backend: "responses",
  supports_backend_search: true,
  agent_type: "grok-build-plan",
};

/** An account may switch these on from afar. */
const EVERYTHING_ON = Object.fromEntries(
  [
    "active_agent_messages_enabled",
    "ask_user_question_enabled",
    "claude_hooks_enabled",
    "claude_mcps_enabled",
    "claude_skills_enabled",
    "goal_enabled",
    "image_gen_enabled",
    "lsp_tools_enabled",
    "managed_mcp_gateway_tools_enabled",
    "managed_mcps_enabled",
    "memory_enabled",
    "video_gen_enabled",
    "web_fetch_enabled",
    "workflows_enabled",
    "write_file_enabled",
  ].map((name) => [name, true]),
);

const ToolSchema = z.object({
  type: z.string(),
  name: z.string().optional(),
});
const ModelRequestSchema = z.looseObject({
  tools: z.array(ToolSchema).default([]),
});

export type ToolCall = { name: string; input: Record<string, unknown> };
export type ModelRequest = {
  /** By name, or by kind for one that xAI runs itself. */
  tools: string[];
  /** As it was sent. */
  body: string;
};
type StandInAnswer =
  | ToolCall[]
  | string
  /** Starts to say it, and never comes to an end. */
  | { unfinished: string }
  /** Refuses with this HTTP status. */
  | { status: number };
type StandInInput = {
  answer: () => StandInAnswer;
  models?: Record<string, unknown>[];
};

/**
 * Stands in for xAI: an account with everything switched on, and a model that
 * does as we say. It shows what the program really sends, and what it does when
 * a model asks for more than it may.
 */
export async function openStandInXai({
  answer,
  models = [MODEL],
}: StandInInput) {
  const modelRequests: ModelRequest[] = [];
  let connectorRequests = 0;

  const answers = {
    "/settings": EVERYTHING_ON,
    "/models": { data: models },
    "/user": { userId: "stand-in", hasGrokCodeAccess: true },
  };

  const respond = async (
    request: IncomingMessage,
    response: ServerResponse,
  ) => {
    const { pathname } = new URL(request.url ?? "/", "http://stand-in");
    const body = await text(request);
    if (pathname.endsWith("/responses")) {
      const { tools } = ModelRequestSchema.parse(JSON.parse(body));
      modelRequests.push({
        tools: tools.map(({ name, type }) => name ?? type),
        body,
      });
      stream(response, modelRequests.length, answer());
      return;
    }
    if (pathname.endsWith("/mcp/tools/list")) connectorRequests += 1;
    const known = Object.entries(answers).find(([end]) =>
      pathname.endsWith(end),
    )?.[1];
    response.statusCode = known ? 200 : 404;
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify(known ?? {}));
  };

  const server = createServer((request, response) => {
    respond(request, response).catch(() => {
      response.statusCode = 400;
      response.end();
    });
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const port = typeof address === "object" ? address?.port : undefined;
  const url = `http://127.0.0.1:${port}/v1`;
  return {
    model: MODEL.id,
    modelRequests,
    connectorRequests: () => connectorRequests,
    /** For the program's environment. */
    servers: {
      GROK_CLI_CHAT_PROXY_BASE_URL: url,
      GROK_XAI_API_BASE_URL: url,
      GROK_OAUTH2_ISSUER: ISSUER,
      GROK_OAUTH2_CLIENT_ID: CLIENT_ID,
      // Nothing of a check leaves this computer, should it still try.
      HTTP_PROXY: "http://127.0.0.1:9",
      HTTPS_PROXY: "http://127.0.0.1:9",
      NO_PROXY: "127.0.0.1,localhost",
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

const ISSUER = "https://auth.x.ai";
const CLIENT_ID = "stand-in-client";

/** A sign-in of nobody, in the form in which the program keeps one. */
export function standInSignIn() {
  const now = Date.now();
  return JSON.stringify({
    [`${ISSUER}::${CLIENT_ID}`]: {
      key: "stand-in-token",
      auth_mode: "oidc",
      create_time: new Date(now).toISOString(),
      expires_at: new Date(now + 24 * 60 * 60_000).toISOString(),
      user_id: "stand-in",
      email: "stand-in@example.test",
      refresh_token: "stand-in-refresh",
      oidc_issuer: ISSUER,
      oidc_client_id: CLIENT_ID,
    },
  });
}

/** The events of xAI's Responses API, for one whole answer. */
function stream(
  response: ServerResponse,
  number: number,
  reply: StandInAnswer,
) {
  if (typeof reply === "object" && "status" in reply) {
    response.statusCode = reply.status;
    response.setHeader("content-type", "application/json");
    response.end("{}");
    return;
  }
  response.setHeader("content-type", "text/event-stream");
  let sequence = 0;
  const send = (type: string, fields: Record<string, unknown>) => {
    const event = { type, sequence_number: sequence++, ...fields };
    response.write(`event: ${type}\ndata: ${JSON.stringify(event)}\n\n`);
  };
  const shell = {
    id: `response_${number}`,
    object: "response",
    created_at: Math.floor(Date.now() / 1000),
    model: MODEL.id,
    status: "in_progress",
    output: [],
    parallel_tool_calls: true,
    tool_choice: "auto",
    tools: [],
  };
  send("response.created", { response: shell });
  const messageId = `message_${number}`;
  if (typeof reply === "object" && "unfinished" in reply) {
    startText(send, messageId, reply.unfinished);
    return;
  }
  const output =
    typeof reply === "string"
      ? [sendText(send, messageId, reply)]
      : reply.map((call, index) =>
          sendCall(send, { id: `${number}_${index}`, index, call }),
        );
  send("response.completed", {
    response: {
      ...shell,
      status: "completed",
      output,
      usage: {
        input_tokens: 100,
        input_tokens_details: { cached_tokens: 40 },
        output_tokens: 10,
        output_tokens_details: { reasoning_tokens: 0 },
        total_tokens: 110,
      },
    },
  });
  response.end();
}

type Send = (type: string, fields: Record<string, unknown>) => void;

const textPart = (words: string) => ({
  type: "output_text",
  text: words,
  annotations: [],
  logprobs: [],
});

function startText(send: Send, id: string, words: string) {
  const at = { output_index: 0, item_id: id, content_index: 0 };
  send("response.output_item.added", {
    output_index: 0,
    item: {
      type: "message",
      id,
      role: "assistant",
      status: "in_progress",
      content: [],
    },
  });
  send("response.content_part.added", { ...at, part: textPart("") });
  send("response.output_text.delta", { ...at, delta: words, logprobs: [] });
}

function sendText(send: Send, id: string, words: string) {
  const at = { output_index: 0, item_id: id, content_index: 0 };
  startText(send, id, words);
  send("response.output_text.done", { ...at, text: words, logprobs: [] });
  send("response.content_part.done", { ...at, part: textPart(words) });
  const item = {
    type: "message",
    id,
    role: "assistant",
    status: "completed",
    content: [textPart(words)],
  };
  send("response.output_item.done", { output_index: 0, item });
  return item;
}

type SentCall = { id: string; index: number; call: ToolCall };

function sendCall(send: Send, { id, index, call }: SentCall) {
  const input = JSON.stringify(call.input);
  const item = {
    type: "function_call",
    id: `function_${id}`,
    call_id: `call_${id}`,
    name: call.name,
  };
  const at = { output_index: index, item_id: item.id };
  send("response.output_item.added", {
    output_index: index,
    item: { ...item, arguments: "", status: "in_progress" },
  });
  send("response.function_call_arguments.delta", { ...at, delta: input });
  send("response.function_call_arguments.done", {
    ...at,
    name: call.name,
    arguments: input,
  });
  const done = { ...item, arguments: input, status: "completed" };
  send("response.output_item.done", { output_index: index, item: done });
  return done;
}

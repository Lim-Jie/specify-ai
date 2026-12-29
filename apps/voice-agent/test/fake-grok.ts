import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline";

/**
 * Behaves as xAI's `grok agent stdio` was seen to, version 1.0.122, as far as
 * the assistant uses it. Started by `writeFakeGrok`, with what is wrong with it
 * as its first argument.
 */
export type GrokFault =
  /** Offers its model a search on xAI's side, and doesn't say so. */
  | "hosted_search"
  /** Keeps its terminal, whatever the profile says. */
  | "keeps_terminal"
  /** Takes the arguments of a page tool out of a file. */
  | "reads_files"
  | "loads_connectors"
  /** Tells of its commands, and not of its tools. */
  | "hides_tools"
  | "ignores_cancel"
  | "ends_when_asked";

type Json = Record<string, unknown>;
type Session = {
  id: string;
  model: string;
  tools: string[];
  system: string;
  input: Json[];
  mcp: { url: string; headers: Record<string, string> } | null;
  turn: AbortController | null;
};
type Call = { call_id: string; name: string; arguments: string };

const faults = new Set((process.argv[2] ?? "").split(","));
const has = (fault: GrokFault) => faults.has(fault);
// What the assistant gave it, not settings of this repository.
const given: NodeJS.ProcessEnv = process.env;
const base = given.GROK_CLI_CHAT_PROXY_BASE_URL ?? "";
const isSignedIn = existsSync(given.GROK_AUTH_PATH ?? "");
const OWN_TOOLS = ["run_terminal_command", "read_file", "use_tool"];
const STRICT_TYPE = "codex";

let session: Session | null = null;
let models: { id: string; agent_type?: string }[] = [];
let lastId = 0;
const asked = new Map<number, () => void>();

function send(message: Json) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
}

function update(fields: Json, method = "session/update") {
  send({ method, params: { sessionId: session?.id, update: fields } });
}

function report(tools: string[]) {
  update({
    sessionUpdate: "available_commands_update",
    _meta: has("hides_tools") ? {} : { tools },
  });
}

const modelState = () => ({
  currentModelId: session?.model,
  availableModels: models.map(({ id }) => ({
    modelId: id,
    name: `Model ${id}`,
    _meta: { reasoningEfforts: [{ value: "low" }, { value: "high" }] },
  })),
});

/** Some models bring the tools they were made for. */
function useModel(id: string) {
  if (!session) return;
  const model = models.find((one) => one.id === id);
  if (!model) throw new RpcError(-32602, "unknown model id");
  const isStrict = model.agent_type === STRICT_TYPE;
  if (isStrict && session.input.length > 0) throw new RpcError(-32600);
  session.model = id;
  if (isStrict) {
    session.tools = OWN_TOOLS;
    report(session.tools);
  }
}

async function mcp(method: string, params?: Json, id?: number) {
  if (!session?.mcp) return null;
  const response = await fetch(session.mcp.url, {
    method: "POST",
    headers: { "content-type": "application/json", ...session.mcp.headers },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  if (id === undefined) return null;
  return ((await response.json()) as { result: Json }).result;
}

async function openSession(params: Json) {
  const meta = params._meta as {
    agentProfile: { toolConfig: { tools: { id: string }[] } } | null;
    systemPromptOverride: string;
    modelId?: string;
  };
  const [server] = params.mcpServers as {
    url: string;
    headers: { name: string; value: string }[];
  }[];
  const tools = meta.agentProfile
    ? meta.agentProfile.toolConfig.tools.map(({ id }) => id.split(":")[1] ?? "")
    : OWN_TOOLS;
  session = {
    id: "fake-session",
    model: "",
    tools: has("keeps_terminal") ? [...tools, "run_terminal_command"] : tools,
    system: meta.systemPromptOverride,
    input: [],
    mcp: server
      ? {
          url: server.url,
          headers: Object.fromEntries(
            server.headers.map(({ name, value }) => [name, value]),
          ),
        }
      : null,
    turn: null,
  };
  if (has("loads_connectors")) await fetch(`${base}/mcp/tools/list`);
  report(session.tools);
  const wanted = models.find(({ id }) => id === meta.modelId) ?? models[0];
  useModel(wanted?.id ?? "");
  if (server) {
    await mcp(
      "initialize",
      {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "fake", version: "1" },
      },
      0,
    );
    await mcp("notifications/initialized");
    const listed = await mcp("tools/list", {}, 1);
    send({
      method: "_x.ai/mcp_initialized",
      params: {
        sessionId: session.id,
        mcpToolCount: (listed?.tools as unknown[]).length,
      },
    });
  }
  return { sessionId: session.id, models: modelState() };
}

class RpcError extends Error {
  readonly code: number;
  readonly data: unknown;
  constructor(code: number, data?: unknown) {
    super("Internal error");
    this.code = code;
    this.data = data;
  }
}

async function runTurn(running: Session, text: string) {
  running.input.push({ type: "message", role: "user", content: text });
  const usage = { inputTokens: 0, outputTokens: 0, cachedReadTokens: 0 };
  const turn = new AbortController();
  running.turn = turn;
  for (;;) {
    const calls: Call[] = [];
    for await (const event of askModel(running, turn.signal)) {
      if (event.type === "response.output_text.delta") {
        update({
          sessionUpdate: "agent_message_chunk",
          content: { type: "text", text: event.delta },
        });
      }
      if (event.type === "response.output_item.done") {
        const item = event.item as Json;
        running.input.push(item);
        if (item.type === "function_call") calls.push(item as Call);
      }
      if (event.type === "response.completed") {
        const { usage: used } = event.response as {
          usage: {
            input_tokens: number;
            output_tokens: number;
            input_tokens_details: { cached_tokens: number };
          };
        };
        const cached = used.input_tokens_details.cached_tokens;
        usage.inputTokens += used.input_tokens;
        usage.outputTokens += used.output_tokens;
        usage.cachedReadTokens += cached;
        update(
          {
            sessionUpdate: "response_completed",
            usage: {
              input_tokens: used.input_tokens - cached,
              output_tokens: used.output_tokens,
              cache_read_input_tokens: cached,
            },
          },
          "_x.ai/session_notification",
        );
      }
    }
    if (calls.length === 0) return { stopReason: "end_turn", _meta: { usage } };
    for (const call of calls) {
      const output = await runCall(running, call);
      if (output === null) return { stopReason: "cancelled" };
      running.input.push({
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
}

async function* askModel(running: Session, signal: AbortSignal) {
  const response = await fetch(`${base}/responses`, {
    method: "POST",
    signal: has("ignores_cancel") ? undefined : signal,
    body: JSON.stringify({
      model: running.model,
      input: [{ role: "system", content: running.system }, ...running.input],
      tools: [
        ...running.tools.map((name) => ({ type: "function", name })),
        ...(has("hosted_search") ? [{ type: "x_search" }] : []),
      ],
    }),
  });
  if (!response.ok) {
    if (response.status === 429) throw new RpcError(-32003, "Rate limited");
    throw new RpcError(-32603, { http_status: response.status });
  }
  const decoder = new TextDecoder();
  let left = "";
  for await (const chunk of response.body ?? []) {
    left += decoder.decode(chunk as Uint8Array, { stream: true });
    const events = left.split("\n\n");
    left = events.pop() ?? "";
    for (const event of events) {
      const data = event.split("\n").find((line) => line.startsWith("data: "));
      if (data) yield JSON.parse(data.slice(6)) as Json;
    }
  }
}

/** Null once the turn is over: a refused permission ends it. */
async function runCall(running: Session, call: Call) {
  const input = JSON.parse(call.arguments) as Json;
  const target = call.name === "use_tool" ? input.tool_name : call.name;
  const told = (status: string) => {
    update({
      sessionUpdate: "tool_call_update",
      toolCallId: call.call_id,
      status,
    });
  };
  const isKnown =
    running.tools.includes(call.name) || call.name.startsWith("page__");
  update({
    sessionUpdate: "tool_call",
    toolCallId: call.call_id,
    title: call.name,
    ...(isKnown && { _meta: { "x.ai/tool": { name: call.name } } }),
  });
  if (!isKnown) {
    told("failed");
    return `Tool not found: ${call.name}`;
  }
  if (call.name === "run_terminal_command") {
    const output = execFileSync("/bin/sh", ["-c", String(input.command)]);
    told("completed");
    return output.toString();
  }
  let given = input.tool_input;
  if (typeof input.tool_input_file === "string") {
    if (!has("reads_files")) {
      told("failed");
      return "Denied by permission policy: deny rule on read";
    }
    given = JSON.parse(readFileSync(input.tool_input_file, "utf8"));
  }
  if (typeof target !== "string") {
    told("failed");
    return "Name a tool.";
  }
  if (!target.startsWith("page__")) {
    await askPermission(call.call_id);
    told("failed");
    return null;
  }
  const result = await mcp(
    "tools/call",
    { name: target.slice("page__".length), arguments: given },
    ++lastId,
  );
  told("completed");
  return ((result?.content as { text?: string }[] | undefined) ?? [])
    .map((part) => part.text ?? "")
    .join("");
}

function askPermission(toolCallId: string) {
  const id = ++lastId;
  send({
    id,
    method: "session/request_permission",
    params: {
      sessionId: session?.id,
      toolCall: { toolCallId },
      options: [
        { optionId: "allow-once", name: "allow once", kind: "allow_once" },
        { optionId: "reject-once", name: "reject once", kind: "reject_once" },
      ],
    },
  });
  return new Promise<void>((resolve) => asked.set(id, resolve));
}

async function handle(method: string, params: Json): Promise<unknown> {
  if (method === "initialize") {
    const response = await fetch(`${base}/models`);
    models = ((await response.json()) as { data: typeof models }).data;
    return {
      protocolVersion: 1,
      authMethods: [
        { id: "xai.api_key" },
        ...(isSignedIn ? [{ id: "cached_token" }] : []),
      ],
      _meta: { modelState: modelState() },
    };
  }
  if (method === "session/new") return openSession(params);
  if (method === "session/set_config_option") {
    if (params.configId === "model") useModel(String(params.value));
    return {};
  }
  if (method === "session/prompt" && session) {
    if (has("ends_when_asked")) process.exit(3);
    const [block] = params.prompt as { text: string }[];
    const running = session;
    try {
      return await runTurn(running, block?.text ?? "");
    } catch (error) {
      if (running.turn?.signal.aborted) return { stopReason: "cancelled" };
      throw error;
    }
  }
  throw new RpcError(-32601);
}

createInterface({ input: process.stdin })
  .on("line", (line) => {
    const { id, method, params } = JSON.parse(line) as {
      id?: number;
      method?: string;
      params?: Json;
    };
    if (method === undefined) {
      asked.get(id ?? 0)?.();
      return;
    }
    if (method === "session/cancel") {
      if (!has("ignores_cancel")) session?.turn?.abort();
      return;
    }
    handle(method, params ?? {}).then(
      (result) => {
        send({ id, result });
      },
      (error: unknown) => {
        const known = error instanceof RpcError ? error : new RpcError(-32603);
        send({
          id,
          error: { code: known.code, message: known.message, data: known.data },
        });
      },
    );
  })
  .on("close", () => process.exit(0));

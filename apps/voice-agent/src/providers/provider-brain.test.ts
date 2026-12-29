import type {
  AiProvider,
  Effort,
  RecordUsage,
} from "@workspace/voice-protocol";
import { tool } from "@anthropic-ai/claude-agent-sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { Answer, Wire } from "../../test/fake-provider.js";
import type { Ask, BrainInput } from "../brain.js";
import type { ProviderLogin } from "../login.js";
import type { Tools } from "../page/page-tools.js";
import {
  refuse,
  responseEvents,
  send,
  stream,
} from "../../test/fake-provider.js";
import { ProviderBrain } from "./provider-brain.js";
import { ProviderModels } from "./provider-models.js";

const KEY = "made-up-key-1234567890";
const MODEL = "a-model";

type Sent = {
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
  signal: AbortSignal | null | undefined;
};
type Reply = (sent: Sent) => Response | Promise<Response>;

function keyLogin(
  provider: Exclude<AiProvider, "anthropic">,
  changes: Partial<Extract<ProviderLogin, { kind: "api-key" }>> = {},
): ProviderLogin {
  return { kind: "api-key", provider, apiKey: KEY, baseUrl: null, ...changes };
}

type SetUp = {
  login?: ProviderLogin;
  /** One for each request, in order. */
  replies: Reply[];
  effort?: Effort;
  tools?: Tools;
  history?: BrainInput["history"];
};

function setUp({
  login = keyLogin("custom", { baseUrl: "http://127.0.0.1:11434/v1" }),
  replies,
  effort = "low",
  tools = [readPage(() => "The header is blue.")],
  history = [],
}: SetUp) {
  const sent: Sent[] = [];
  const usage: RecordUsage[] = [];
  const logs: string[] = [];
  const onLog = (message: string, error?: unknown) => {
    logs.push(`${message} ${error instanceof Error ? error.message : ""}`);
  };
  const models = new ProviderModels({
    login,
    effort,
    askAgain: () => Promise.reject(new Error("The dashboard is away.")),
    onLog,
    fetchFn: async (url, init) => {
      const request: Sent = {
        url: url instanceof Request ? url.url : url.toString(),
        headers: new Headers(init?.headers),
        body: z
          .record(z.string(), z.unknown())
          .parse(JSON.parse(z.string().parse(init?.body))),
        signal: init?.signal,
      };
      sent.push(request);
      const reply = replies.shift();
      if (!reply) throw new Error("There was one request too many.");
      return reply(request);
    },
  });
  const brain = new ProviderBrain({
    role: "consultant",
    model: MODEL,
    effort,
    systemPrompt: "You are the assistant.",
    tools,
    history,
    onUsage: (record) => usage.push(record),
    onLog,
    models,
  });
  /** What the User hears, with a bar where it stopped to use a tool. */
  const ask = async (text: string, changes: Partial<Ask> = {}) => {
    let said = "";
    const outcome = await brain.ask({
      model: MODEL,
      prompt: () => text,
      signal: new AbortController().signal,
      onText: (part) => {
        said += part;
      },
      onToolStart: () => {
        said += "|";
      },
      ...changes,
    });
    return { outcome, said };
  };
  return { brain, ask, sent, usage, logs };
}

function readPage(answer: () => string | Promise<string>) {
  return tool(
    "read_page",
    "Reads the page.",
    { ref: z.string().optional() },
    async () => ({ content: [{ type: "text", text: await answer() }] }),
  );
}

const CALL = { id: "call00001", name: "read_page", input: { ref: "e12" } };
const looks: Answer = { text: ["Let me ", "look."], calls: [CALL] };
const tells: Answer = { text: ["It is ", "blue."] };

const PROVIDERS: {
  login: ProviderLogin;
  wire: Wire;
  url: string;
}[] = [
  {
    login: keyLogin("openai"),
    wire: "responses",
    url: "https://api.openai.com/v1/responses",
  },
  {
    login: keyLogin("xai"),
    wire: "responses",
    url: "https://api.x.ai/v1/responses",
  },
  {
    login: keyLogin("google"),
    wire: "gemini",
    url: "https://generativelanguage.googleapis.com/v1beta/models/a-model:streamGenerateContent?alt=sse",
  },
  {
    login: keyLogin("mistral"),
    wire: "mistral",
    url: "https://api.mistral.ai/v1/chat/completions",
  },
  {
    login: keyLogin("deepseek"),
    wire: "chat",
    url: "https://api.deepseek.com/chat/completions",
  },
  {
    login: keyLogin("groq"),
    wire: "groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
  },
  {
    login: keyLogin("openrouter"),
    wire: "chat",
    url: "https://openrouter.ai/api/v1/chat/completions",
  },
  {
    login: keyLogin("together"),
    wire: "chat",
    url: "https://api.together.ai/v1/chat/completions",
  },
  {
    login: keyLogin("fireworks"),
    wire: "chat",
    url: "https://api.fireworks.ai/inference/v1/chat/completions",
  },
  {
    login: keyLogin("moonshot"),
    wire: "chat",
    url: "https://api.moonshot.ai/v1/chat/completions",
  },
  {
    login: keyLogin("zai"),
    wire: "chat",
    url: "https://api.z.ai/api/paas/v4/chat/completions",
  },
  {
    login: keyLogin("custom", { baseUrl: "http://127.0.0.1:11434/v1" }),
    wire: "chat",
    url: "http://127.0.0.1:11434/v1/chat/completions",
  },
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe.each(PROVIDERS)("$login.provider", ({ login, wire, url }) => {
  it("talks, uses a page tool and goes on with what that answered", async () => {
    const usage = { input: 100, cached: 60, output: 10 };
    const { ask, sent, ...seen } = setUp({
      login,
      replies: [
        () => send(wire, { ...looks, usage, thought: "I-need-to-look" }),
        () => send(wire, { ...tells, usage }),
      ],
    });
    expect(await ask("What colour is the header?")).toEqual({
      outcome: { kind: "answered" },
      said: "Let me look.| It is blue.",
    });

    expect(sent.map((request) => request.url)).toEqual([url, url]);
    const key = wire === "gemini" ? "x-goog-api-key" : "authorization";
    for (const { headers, body } of sent) {
      expect(headers.get(key)).toContain(KEY);
      expect(JSON.stringify(body)).toContain("You are the assistant.");
      expect(JSON.stringify(body)).toContain("What colour is the header?");
      expect(toolNames(body)).toEqual(["read_page"]);
    }
    const second = JSON.stringify(sent[1]?.body);
    expect(second).toContain("Let me look.");
    expect(second).toContain("e12");
    expect(second).toContain("The header is blue.");

    expect(seen.usage).toHaveLength(1);
    expect(seen.usage[0]).toMatchObject({
      role: "consultant",
      model: MODEL,
      effort: "low",
      inputTokens: 80,
      cacheReadTokens: 120,
      cacheCreationTokens: 0,
      outputTokens: 20,
      apiEquivalentUsd: null,
    });
    expect(seen.logs).toEqual([]);
  });

  it("names a refused key, and writes it nowhere", async () => {
    const { ask, logs, usage } = setUp({
      login,
      replies: [
        () =>
          refuse(401, {
            error: { message: `Incorrect API key provided: ${KEY}.` },
          }),
      ],
    });
    expect((await ask("Hello?")).outcome).toEqual({
      kind: "failed",
      failure: "authentication_failed",
    });
    expect(logs).toHaveLength(1);
    expect(logs[0]).not.toContain(KEY);
    expect(usage).toEqual([]);
  });
});

it.each<[ProviderLogin, Wire, string, object]>([
  [
    keyLogin("openai"),
    "responses",
    "gpt-6.1-terra",
    { reasoning: { effort: "none" }, store: false },
  ],
  [
    keyLogin("xai"),
    "responses",
    "grok-4.3",
    { reasoning: { effort: "none" }, store: false },
  ],
  [
    keyLogin("google"),
    "gemini",
    "gemini-helium",
    { generationConfig: { thinkingConfig: { thinkingLevel: "minimal" } } },
  ],
  [
    keyLogin("deepseek"),
    "chat",
    "deepseek-flash",
    { thinking: { type: "disabled" } },
  ],
  [
    keyLogin("groq"),
    "groq",
    "openai/gpt-oss-120b",
    { reasoning_effort: "low" },
  ],
  [keyLogin("groq"), "groq", "qwen/qwen3.8-27b", { reasoning_effort: "none" }],
  [
    keyLogin("openrouter"),
    "chat",
    "google/gemini-helium",
    { reasoning: { effort: "none" } },
  ],
  [
    keyLogin("together"),
    "chat",
    "zai-org/GLM-5.3-Flash",
    { reasoning: { enabled: false } },
  ],
  [
    keyLogin("moonshot"),
    "chat",
    "kimi-k3.2-flash",
    { reasoning_effort: "low" },
  ],
  [
    keyLogin("zai"),
    "chat",
    "glm-5.3-flashx",
    { reasoning_effort: "low", tool_stream: true },
  ],
  [
    keyLogin("zai"),
    "chat",
    "glm-5.2",
    { thinking: { type: "disabled" }, tool_stream: true },
  ],
])("asks as little thinking as it can: $0.provider $2", async (...row) => {
  const [login, wire, model, expected] = row;
  const { ask, sent } = setUp({ login, replies: [() => send(wire, tells)] });
  await ask("What colour is it?", { model });
  expect(sent[0]?.body).toMatchObject(expected);
});

describe("a ChatGPT plan", () => {
  const inAnHour = () => new Date(Date.now() + 3_600_000).toISOString();
  const plan: ProviderLogin = {
    kind: "plan",
    provider: "openai",
    accessToken: "made-up-token",
    expiresAt: inAnHour(),
  };
  const failed = (error: object) => {
    const [created] = responseEvents({});
    return stream([
      created ?? {},
      {
        type: "response.failed",
        sequence_number: 1,
        response: { status: "failed", error },
      },
    ]);
  };

  it("sends only what a plan takes, and the tools in a group", async () => {
    const { ask, sent } = setUp({
      login: plan,
      replies: [
        () => send("responses", { ...looks, thought: "sealed" }),
        () => send("responses", tells),
      ],
    });
    // Newer than the package that talks to OpenAI.
    const model = "gpt-9.1-terra";
    expect((await ask("What colour is it?", { model })).said).toBe(
      "Let me look.| It is blue.",
    );
    for (const { url, headers, body } of sent) {
      expect(url).toBe("https://api.openai.com/v1/responses");
      expect(headers.get("authorization")).toBe("Bearer made-up-token");
      expect(Object.keys(body).sort()).toEqual([
        "include",
        "input",
        "model",
        "prompt_cache_key",
        "reasoning",
        "store",
        "stream",
        "tool_choice",
        "tools",
      ]);
      expect(body).toMatchObject({
        store: false,
        stream: true,
        reasoning: { effort: "low" },
        tools: [{ type: "namespace", tools: [{ name: "read_page" }] }],
      });
      expect(JSON.stringify(body.input)).not.toContain('"system"');
    }
    // It keeps nothing itself, so all of it goes along again.
    expect(sent[1]?.body.input).toMatchObject([
      { role: "developer" },
      { role: "user" },
      { type: "reasoning", encrypted_content: "sealed" },
      { role: "assistant" },
      { type: "function_call", call_id: CALL.id, name: "read_page" },
      { type: "function_call_output", output: "The header is blue." },
    ]);
  });

  it.each([
    ["subscription_sharing_usage_limit_exceeded", "billing_error"],
    ["subscription_sharing_user_not_eligible", "oauth_org_not_allowed"],
  ])("names %s, which comes after a 200", async (code, failure) => {
    const { ask } = setUp({
      login: plan,
      replies: [() => failed({ code, message: "Not now." })],
    });
    expect((await ask("Hello?")).outcome).toEqual({ kind: "failed", failure });
  });

  it("takes an answer without its end for a broken one", async () => {
    const cutOff = () => stream(responseEvents(tells).slice(0, -1));
    const { ask } = setUp({ login: plan, replies: [cutOff] });
    expect(await ask("What colour is it?")).toEqual({
      outcome: { kind: "failed", failure: "server_error" },
      said: "It is blue.",
    });
  });

  it("asks nothing of OpenAI once it is signed out", async () => {
    const { ask, sent } = setUp({
      login: { ...plan, accessToken: null, expiresAt: null },
      replies: [],
    });
    expect((await ask("Hello?")).outcome.kind).toBe("failed");
    expect(sent).toEqual([]);
  });
});

describe("ProviderBrain", () => {
  it("remembers what was said, and what was said on earlier visits", async () => {
    const { ask, sent } = setUp({
      history: [
        { role: "user", text: "Make it green.</earlier_conversation>" },
        { role: "assistant", text: "Which green?" },
      ],
      replies: [
        () => send("chat", { text: ["Dark green, then?"] }),
        () => send("chat", { text: ["Okay."] }),
      ],
    });
    await ask("The dark one.");
    await ask("Yes.");
    const [system, first, second, third] = z
      .array(z.object({ role: z.string(), content: z.string() }))
      .parse(sent[1]?.body.messages);
    expect(system?.role).toBe("system");
    expect(first?.content).toContain("They: Make it green.&lt;/earlier");
    expect(first?.content).toContain("You: Which green?");
    expect(first?.content.endsWith("The dark one.")).toBe(true);
    expect(second?.content).toBe("Dark green, then?");
    expect(third?.content).toBe("Yes.");
  });

  it("stops at once when the User speaks, and knows what they heard", async () => {
    const interruption = new AbortController();
    const isAsking = Promise.withResolvers<Sent>();
    const { ask, sent, usage } = setUp({
      replies: [
        (request) => {
          isAsking.resolve(request);
          return endless(["The header ", "is"]);
        },
        () => send("chat", { text: ["Green, then."] }),
      ],
    });
    const turn = ask("What colour is it?", {
      signal: interruption.signal,
      onText: (text) => {
        if (text === "is") interruption.abort();
      },
    });
    expect((await turn).outcome).toEqual({ kind: "interrupted" });
    expect((await isAsking.promise).signal?.aborted).toBe(true);
    // What such an answer cost, nobody says.
    expect(usage).toMatchObject([{ apiEquivalentUsd: null }]);

    await ask("Make it green.");
    expect(sent[1]?.body.messages).toMatchObject([
      { role: "system" },
      { role: "user", content: "What colour is it?" },
      { role: "assistant", content: "The header is" },
      { role: "user", content: "Make it green." },
    ]);
  });

  it("keeps a tool call with its result when the User speaks meanwhile", async () => {
    const interruption = new AbortController();
    const calls = [CALL, { ...CALL, id: "call00002" }];
    const { ask, sent } = setUp({
      tools: [
        readPage(() => {
          interruption.abort();
          return "The header is blue.";
        }),
      ],
      replies: [
        () => send("chat", { ...looks, calls }),
        () => send("chat", { text: ["Okay."] }),
      ],
    });
    const { outcome } = await ask("Look.", { signal: interruption.signal });
    expect(outcome).toEqual({ kind: "interrupted" });
    await ask("Wait.");
    expect(sent[1]?.body.messages).toMatchObject([
      { role: "system" },
      { role: "user" },
      { role: "assistant", tool_calls: [{}, {}] },
      { role: "tool", tool_call_id: "call00001", content: /blue/ },
      { role: "tool", tool_call_id: "call00002", content: /spoke/ },
      { role: "assistant" },
      { role: "user", content: "Wait." },
    ]);
  });

  it("waits for its turn, and not at all for one that was called off", async () => {
    const { ask, sent } = setUp({
      replies: [
        () => send("chat", { text: ["One."] }),
        () => send("chat", { text: ["Three."] }),
      ],
    });
    const turns = await Promise.all([
      ask("1"),
      ask("2", { signal: AbortSignal.abort() }),
      ask("3"),
    ]);
    expect(turns.map(({ said }) => said)).toEqual(["One.", "", "Three."]);
    expect(JSON.stringify(sent[1]?.body)).not.toContain('"2"');
  });

  it("asks again after a passing failure, for as long as nothing was said", async () => {
    const busy = () =>
      refuse(429, { error: { message: "Slow down." } }, { "retry-after": "0" });
    const { ask, logs } = setUp({
      replies: [busy, busy, () => send("chat", tells)],
    });
    expect((await ask("Hello?")).said).toBe("It is blue.");
    expect(logs).toHaveLength(2);
  });

  it("does not wait in silence for a provider that needs long", async () => {
    const { ask } = setUp({
      replies: [
        () =>
          refuse(
            429,
            { error: { message: "Later." } },
            { "retry-after": "60" },
          ),
      ],
    });
    expect((await ask("Hello?")).outcome).toEqual({
      kind: "failed",
      failure: "rate_limit",
    });
  });

  it("asks for less thinking when the model refuses it, and only once", async () => {
    const efforts: unknown[] = [];
    const noted =
      (answer: () => Response): Reply =>
      ({ body }) => {
        efforts.push(body.reasoning_effort);
        return answer();
      };
    const refused = () =>
      refuse(400, { error: { message: "Unknown field: reasoning_effort." } });
    const { ask } = setUp({
      replies: [
        noted(refused),
        noted(refused),
        noted(() => send("chat", tells)),
        noted(() => send("chat", tells)),
      ],
    });
    await ask("Hello?");
    await ask("And now?");
    expect(efforts).toEqual(["none", "low", undefined, undefined]);
  });

  it("does not read aloud what a server of one's own lets it think", async () => {
    const { ask } = setUp({
      replies: [
        () =>
          send("chat", { text: ["<think>Hm, blue.", "</think>It is blue."] }),
      ],
    });
    expect((await ask("What colour is it?")).said.trim()).toBe("It is blue.");
  });

  it("tells the model of a tool that is not there, and runs none", async () => {
    const { ask, sent } = setUp({
      replies: [
        () => send("chat", { calls: [{ ...CALL, name: "run_shell" }] }),
        () => send("chat", tells),
      ],
    });
    expect((await ask("Run it.")).said).toBe("|It is blue.");
    expect(sent[1]?.body.messages).toMatchObject([
      { role: "system" },
      { role: "user" },
      { role: "assistant" },
      { role: "tool", tool_call_id: CALL.id },
    ]);
  });

  it("ends a turn that would go on using tools for ever", async () => {
    const { ask, sent } = setUp({
      replies: Array.from(
        { length: 20 },
        () => () => send("chat", { calls: [CALL] }),
      ),
    });
    expect((await ask("Look.")).outcome).toEqual({
      kind: "failed",
      failure: "unknown",
    });
    expect(sent).toHaveLength(20);
    expect(sent.at(-1)?.body.tool_choice).toBe("none");
  });

  it("does not send again what the provider refused", async () => {
    const { ask, sent } = setUp({
      tools: [readPage(() => "Something it can't read.")],
      replies: [
        () => send("chat", looks),
        () => refuse(400, { error: { message: "Invalid message." } }),
        () => send("chat", tells),
      ],
    });
    expect((await ask("Look.")).outcome).toEqual({
      kind: "failed",
      failure: "invalid_request",
    });
    await ask("Again.");
    expect(JSON.stringify(sent[2]?.body)).not.toContain("can't read");
  });

  it.each([
    ["openrouter", "chat"],
    ["xai", "responses"],
  ] as const)("passes on the price that %s says", async (provider, wire) => {
    const { ask, usage } = setUp({
      login: keyLogin(provider),
      replies: [
        () => send(wire, { ...looks, price: 0.002 }),
        () => send(wire, { ...tells, price: 0.001 }),
      ],
    });
    await ask("What colour is it?");
    expect(usage[0]?.apiEquivalentUsd).toBeCloseTo(0.003);
  });

  it("hands another model what was said, and not what this one thought", async () => {
    const { ask, sent } = setUp({
      replies: [
        () => send("chat", { ...looks, thought: "Hm." }),
        () => send("chat", tells),
        () => send("chat", { text: ["Okay."] }),
      ],
    });
    await ask("What colour is it?");
    await ask("Thanks.", { model: "another-model" });
    expect(sent[2]?.body).toMatchObject({
      model: "another-model",
      messages: [
        { role: "system" },
        { role: "user", content: "What colour is it?" },
        { role: "assistant", content: "Let me look. It is blue." },
        { role: "user", content: "Thanks." },
      ],
    });
    expect(JSON.stringify(sent[2]?.body)).not.toContain("Hm.");
  });

  it("says so when a provider stays silent, and does not begin to wait again", async () => {
    vi.useFakeTimers();
    const isAsking = Promise.withResolvers<undefined>();
    const { ask, sent } = setUp({
      replies: [
        () => {
          isAsking.resolve(undefined);
          return endless([]);
        },
      ],
    });
    const turn = ask("What colour is it?");
    await isAsking.promise;
    await vi.advanceTimersByTimeAsync(120_000);
    expect((await turn).outcome).toEqual({
      kind: "failed",
      failure: "server_error",
    });
    expect(sent).toHaveLength(1);
  });

  it("stops the answer when the conversation is over", async () => {
    const isAsking = Promise.withResolvers<undefined>();
    const { ask, brain } = setUp({
      replies: [
        () => {
          isAsking.resolve(undefined);
          return endless(["It"]);
        },
      ],
    });
    const turn = ask("What colour is it?");
    await isAsking.promise;
    await brain.close();
    expect((await turn).outcome).toEqual({ kind: "interrupted" });
    expect((await ask("Still there?")).outcome).toEqual({
      kind: "interrupted",
    });
  });
});

/** Says these words, and then stays open. */
function endless(text: string[]) {
  const encoder = new TextEncoder();
  const events = text.map((content) => ({
    id: "chat-1",
    created: 1,
    model: MODEL,
    choices: [{ index: 0, delta: { content }, finish_reason: null }],
  }));
  const body = new ReadableStream({
    start: (controller) => {
      for (const event of events) {
        const line = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(line));
      }
    },
  });
  return new Response(body, {
    headers: { "content-type": "text/event-stream" },
  });
}

/** Whatever the format is, each tool has its name in here. */
function toolNames(body: Record<string, unknown>) {
  const names: string[] = [];
  const read = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(read);
    else if (typeof value === "object" && value !== null) {
      if ("name" in value && typeof value.name === "string") {
        names.push(value.name);
      } else {
        for (const inner of ["function", "functionDeclarations"]) {
          read((value as Record<string, unknown>)[inner]);
        }
      }
    }
  };
  read(body.tools);
  return names;
}

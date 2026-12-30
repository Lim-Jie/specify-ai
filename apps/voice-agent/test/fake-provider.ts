/** The APIs of the AI providers, as each of them documents its own. */

type Call = { id: string; name: string; input: Record<string, unknown> };

/** One answer of a model. */
export type Answer = {
  thought?: string;
  text?: string[];
  calls?: Call[];
  usage?: { input: number; cached: number; output: number };
  /** In dollars, from the providers that say it. */
  price?: number;
};

/** `mistral` and `groq` are `chat`, but for where they say the usage. */
export type Wire = "chat" | "mistral" | "groq" | "responses" | "gemini";

const USAGE = { input: 100, cached: 0, output: 10 };
const TICKS_PER_USD = 10_000_000_000;

export function stream(events: object[], ending = ""): Response {
  const text = events.map((event) => `data: ${JSON.stringify(event)}\n\n`);
  return new Response(text.join("") + ending, {
    headers: { "content-type": "text/event-stream" },
  });
}

export function refuse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return Response.json(body, { status, headers });
}

/** What a provider sends for an answer, in the format of its API. */
export function send(wire: Wire, answer: Answer): Response {
  if (wire === "gemini") return stream(geminiEvents(answer));
  if (wire === "responses") return stream(responseEvents(answer));
  return stream(chatEvents(answer, wire), "data: [DONE]\n\n");
}

/** POST /chat/completions, which most providers took over from OpenAI. */
function chatEvents(answer: Answer, wire: "chat" | "mistral" | "groq") {
  const { thought, text = [], calls = [], usage = USAGE, price } = answer;
  const chunk = (delta: object, finish_reason: string | null = null) => ({
    id: "chat-1",
    object: "chat.completion.chunk",
    created: 1_790_000_000,
    model: "a-model",
    choices: [{ index: 0, delta, finish_reason }],
  });
  const last = chunk({}, calls.length > 0 ? "tool_calls" : "stop");
  const used = {
    prompt_tokens: usage.input,
    completion_tokens: usage.output,
    total_tokens: usage.input + usage.output,
    prompt_tokens_details: { cached_tokens: usage.cached },
    ...(price !== undefined && { cost: price }),
  };
  const endings = {
    chat: { last: {}, after: [{ ...last, choices: [], usage: used }] },
    mistral: { last: { usage: used }, after: [] },
    groq: { last: { x_groq: { id: "req_1", usage: used } }, after: [] },
  };
  return [
    chunk({ role: "assistant", content: "" }),
    ...(thought === undefined ? [] : [chunk({ reasoning_content: thought })]),
    ...text.map((content) => chunk({ content })),
    ...calls.flatMap(({ id, name, input }, index) => {
      const [first, second] = halves(JSON.stringify(input));
      return [
        chunk({
          tool_calls: [
            { index, id, type: "function", function: { name, arguments: "" } },
          ],
        }),
        chunk({ tool_calls: [{ index, function: { arguments: first } }] }),
        chunk({ tool_calls: [{ index, function: { arguments: second } }] }),
      ];
    }),
    { ...last, ...endings[wire].last },
    ...endings[wire].after,
  ];
}

/** POST /responses of OpenAI and xAI. */
export function responseEvents(answer: Answer) {
  const { thought, text = [], calls = [], usage = USAGE, price } = answer;
  const response = {
    id: "resp_1",
    object: "response",
    created_at: 1_790_000_000,
    model: "a-model",
    output: [],
  };
  const events: object[] = [
    {
      type: "response.created",
      response: { ...response, status: "in_progress" },
    },
  ];
  let output_index = 0;
  const addItem = (item: object, whole: object, between: object[]) => {
    events.push(
      { type: "response.output_item.added", output_index, item },
      ...between.map((event) => ({ output_index, ...event })),
      { type: "response.output_item.done", output_index, item: whole },
    );
    output_index += 1;
  };
  if (thought !== undefined) {
    const item = { type: "reasoning", id: "rs_1", summary: [] };
    addItem(
      { ...item, status: "in_progress" },
      { ...item, encrypted_content: thought, status: "completed" },
      [],
    );
  }
  if (text.length > 0) {
    const item = { type: "message", id: "msg_1", role: "assistant" };
    const content = [
      { type: "output_text", text: text.join(""), annotations: [] },
    ];
    addItem(
      { ...item, status: "in_progress", content: [] },
      { ...item, status: "completed", content },
      text.map((delta) => ({
        type: "response.output_text.delta",
        item_id: "msg_1",
        content_index: 0,
        delta,
      })),
    );
  }
  for (const { id, name, input } of calls) {
    const item = { type: "function_call", id: `fc_${id}`, call_id: id, name };
    const whole = JSON.stringify(input);
    addItem(
      { ...item, arguments: "", status: "in_progress" },
      { ...item, arguments: whole, status: "completed" },
      [
        ...halves(whole).map((delta) => ({
          type: "response.function_call_arguments.delta",
          item_id: item.id,
          delta,
        })),
        {
          type: "response.function_call_arguments.done",
          item_id: item.id,
          name,
          arguments: whole,
        },
      ],
    );
  }
  events.push({
    type: "response.completed",
    response: {
      ...response,
      status: "completed",
      usage: {
        input_tokens: usage.input,
        input_tokens_details: { cached_tokens: usage.cached },
        output_tokens: usage.output,
        output_tokens_details: { reasoning_tokens: 0 },
        total_tokens: usage.input + usage.output,
        ...(price !== undefined && {
          cost_in_usd_ticks: price * TICKS_PER_USD,
        }),
      },
    },
  });
  return events.map((event, sequence_number) => ({
    sequence_number,
    ...event,
  }));
}

/** POST /models/[model]:streamGenerateContent of Gemini. */
function geminiEvents(answer: Answer) {
  const { thought, text = [], calls = [], usage = USAGE } = answer;
  const chunk = (parts: object[], finishReason?: string) => ({
    candidates: [
      {
        content: { role: "model", parts },
        index: 0,
        ...(finishReason && { finishReason }),
      },
    ],
    usageMetadata: {
      promptTokenCount: usage.input,
      cachedContentTokenCount: usage.cached,
      candidatesTokenCount: usage.output,
      totalTokenCount: usage.input + usage.output,
    },
  });
  return [
    ...text.map((part) => chunk([{ text: part }])),
    ...calls.map(({ name, input }) =>
      chunk([
        {
          functionCall: { name, args: input },
          ...(thought !== undefined && { thoughtSignature: thought }),
        },
      ]),
    ),
    chunk([{ text: "" }], "STOP"),
  ];
}

function halves(text: string) {
  const middle = Math.ceil(text.length / 2);
  return [text.slice(0, middle), text.slice(middle)] as const;
}

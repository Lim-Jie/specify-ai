import type { ServerResponse } from "node:http";
import { once } from "node:events";
import { createServer } from "node:http";
import { z } from "zod";

import type { Answer } from "./fake-provider.js";
import { send } from "./fake-provider.js";

const BodySchema = z.object({
  model: z.string(),
  messages: z.array(
    z.object({
      role: z.enum(["system", "developer", "user", "assistant", "tool"]),
      content: z.string().nullish(),
    }),
  ),
  tools: z.array(z.object({ function: z.object({ name: z.string() }) })),
});
type Message = { role: string; content?: string | null | undefined };

/** Between two words, as a quick model has it. */
const WORD_MS = 40;

const LONG_ANSWER =
  "This page belongs to a store that sells good things for a desk. At the top there is a header with the name of the store and three links. Below it comes one large heading. Under the heading a line says when delivery is free. Then there is one button that leads to the shop. The page ends with a footer.";

/**
 * A model that knows what to do in one talk, behind an API of one's own. It
 * needs no account, and nothing leaves this machine.
 */
export class FakeModelServer {
  readonly requests: z.infer<typeof BodySchema>[] = [];
  /** Requests that were given up before the answer was over. */
  givenUp = 0;
  readonly #server = createServer((request, response) => {
    const answer = async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      const text = Buffer.concat(chunks).toString();
      const body = BodySchema.parse(JSON.parse(text));
      this.requests.push(body);
      response.on("close", () => {
        if (!response.writableFinished) this.givenUp += 1;
      });
      await write(response, send("chat", decide(body.messages)));
    };
    answer().catch((error: unknown) => {
      console.error("The fake model failed.", error);
      response.writeHead(400).end();
    });
  });

  async listen(port: number) {
    this.#server.listen(port, "127.0.0.1");
    await once(this.#server, "listening");
  }

  close() {
    this.#server.close();
    this.#server.closeAllConnections();
  }
}

async function write(response: ServerResponse, { body }: Response) {
  response.writeHead(200, { "content-type": "text/event-stream" });
  const text = await new Response(body).text();
  for (const event of text.split(/(?<=\n\n)/)) {
    if (response.destroyed) return;
    response.write(event);
    await new Promise((resolve) => setTimeout(resolve, WORD_MS));
  }
  response.end();
}

/** What the model says next in the talk. */
export function decide(messages: Message[]): Answer {
  const last = messages.at(-1);
  if (last?.role === "tool") return afterTool(last.content ?? "");
  const said = /<user_said>\n(.*)\n<\/user_said>/s.exec(last?.content ?? "");
  const text = said?.[1] ?? "";
  if (/describe/i.test(text)) return { text: words(LONG_ANSWER) };
  if (/links/i.test(text)) {
    return { text: words("Let me look."), calls: [call("read_page", {})] };
  }
  if (/our story/i.test(text)) {
    return {
      text: words("I will write that down."),
      calls: [
        call("draft_comment", {
          title: "Rename the About link",
          comment: "The About link in the header should say Our story.",
          current_state: "The link says About.",
          request_type: "frontend",
          original_request: text,
          ref: "e5",
        }),
      ],
    };
  }
  if (/yes/i.test(text)) return { calls: [call("save_comment", {})] };
  const isRemembered = messages.some(({ content }) =>
    /forty two/i.test(content ?? ""),
  );
  return { text: words(isRemembered ? "It was forty two." : "Okay.") };
}

function afterTool(result: string): Answer {
  if (/Good things/.test(result)) {
    return { text: words("The header links to Shop, About and the cart.") };
  }
  if (/draft/i.test(result)) {
    return { text: words("Rename the About link. Shall I send it?") };
  }
  return { text: words("It is sent.") };
}

function call(name: string, input: Record<string, unknown>) {
  return { id: `call_${name}`, name, input };
}

function words(text: string) {
  return text.split(/(?<= )/);
}

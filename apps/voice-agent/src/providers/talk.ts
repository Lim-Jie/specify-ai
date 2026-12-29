import type { ModelMessage } from "ai";

/**
 * About 40,000 tokens. It is sent again with each request, which costs time and
 * money, and the smallest models we know of hold 128,000.
 */
const LONGEST = 160_000;
/** Well below, since each cut makes the provider read everything afresh. */
const SHORTENED = 80_000;

const CUT_OFF = "I stopped there.";

/**
 * What was said and done so far, for a provider that remembers nothing: it gets
 * all of it with each request. Kept by turn, so that a cut never parts a tool
 * call from its result, which every provider would refuse.
 */
export class Talk {
  #turns: ModelMessage[][] = [];

  /** Never two from the User in a row, which some providers refuse. */
  get messages() {
    const messages: ModelMessage[] = [];
    for (const message of this.#turns.flat()) {
      const last = messages.at(-1);
      if (message.role === "user" && last?.role === "user") {
        const texts = textsOf([last, message]);
        messages.splice(-1, 1, userMessage(texts.join("\n\n")));
      } else {
        messages.push(message);
      }
    }
    return messages;
  }

  /** Begins a turn with what the User said. */
  hear(text: string) {
    // The turn before ended while a tool was at work. Some providers refuse a
    // User message right after what a tool answered.
    if (this.#turns.at(-1)?.at(-1)?.role === "tool") {
      this.add(assistantMessage(CUT_OFF));
    }
    this.#turns.push([userMessage(text)]);
    if (sizeOf(this.#turns) > LONGEST) this.#shorten(SHORTENED);
  }

  /** What the model said or did, or what its tools answered. */
  add(...messages: ModelMessage[]) {
    this.#turns.at(-1)?.push(...messages);
  }

  /**
   * Leaves only what was said. After a refusal too: whatever the provider did
   * not take would otherwise be sent again with every turn.
   */
  forgetWork() {
    this.#turns = this.#turns.map(onlySaid);
  }

  /** The oldest turns lose what was looked up first, and then go altogether. */
  #shorten(size: number) {
    const earlier = this.#turns.length - 1;
    for (let at = 0; at < earlier && sizeOf(this.#turns) > size; at += 1) {
      this.#turns[at] = onlySaid(this.#turns[at] ?? []);
    }
    while (this.#turns.length > 1 && sizeOf(this.#turns) > size) {
      this.#turns.shift();
    }
  }
}

function onlySaid(turn: ModelMessage[]): ModelMessage[] {
  const asked = textsOf(turn.filter(({ role }) => role === "user"));
  const answered = textsOf(turn.filter(({ role }) => role === "assistant"));
  return [
    userMessage(asked.join("\n\n")),
    ...(answered.length > 0 ? [assistantMessage(answered.join(" "))] : []),
  ];
}

export function assistantMessage(text: string): ModelMessage {
  return { role: "assistant", content: [{ type: "text", text }] };
}

function userMessage(text: string): ModelMessage {
  return { role: "user", content: [{ type: "text", text }] };
}

function textsOf(messages: ModelMessage[]) {
  return messages.flatMap(({ content }) => {
    if (typeof content === "string") return [content];
    return content.flatMap((part) => (part.type === "text" ? [part.text] : []));
  });
}

function sizeOf(turns: ModelMessage[][]) {
  return JSON.stringify(turns).length;
}

import type { ModelMessage } from "ai";
import { describe, expect, it } from "vitest";

import { assistantMessage, Talk } from "./talk.js";

const LONG = "x".repeat(20_000);

/** A turn in which the model looked something up. */
function look(talk: Talk, turn: number, found: string) {
  const toolCallId = `call-${turn}`;
  const toolName = "read_page";
  talk.hear(`Question ${turn}`);
  talk.add(
    {
      role: "assistant",
      content: [
        { type: "text", text: "Let me look." },
        { type: "tool-call", toolCallId, toolName, input: {} },
      ],
    },
    {
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId,
          toolName,
          output: { type: "text", value: found },
        },
      ],
    },
    assistantMessage(`Answer ${turn}`),
  );
}

function idsOf(messages: ModelMessage[], type: "tool-call" | "tool-result") {
  return messages.flatMap(({ content }) =>
    typeof content === "string"
      ? []
      : content.flatMap((part) =>
          part.type === type ? [part.toolCallId] : [],
        ),
  );
}

describe("Talk", () => {
  it("grows no longer than a model can hold, and parts no call from its result", () => {
    const talk = new Talk();
    for (let turn = 1; turn <= 60; turn += 1) {
      look(talk, turn, LONG);
      const { messages } = talk;
      expect(JSON.stringify(messages).length).toBeLessThan(200_000);
      expect(idsOf(messages, "tool-call")).toEqual(
        idsOf(messages, "tool-result"),
      );
      expect(messages[0]?.role).toBe("user");
    }
    const all = JSON.stringify(talk.messages);
    expect(all).toContain("Answer 60");
    // What was said is kept for longer than what was looked up.
    expect(all).toContain("Question 1");
    expect(idsOf(talk.messages, "tool-call")).not.toContain("call-1");
  });

  it("drops the oldest talk once that alone is too long", () => {
    const talk = new Talk();
    for (let turn = 1; turn <= 20; turn += 1) talk.hear(`${turn} ${LONG}`);
    const all = JSON.stringify(talk.messages);
    expect(all.length).toBeLessThan(200_000);
    expect(all).not.toContain('"1 x');
    expect(all).toContain("20 x");
  });

  it("says once what the User said twice without an answer", () => {
    const talk = new Talk();
    talk.hear("Make it blue.");
    talk.hear("No, green.");
    expect(talk.messages).toEqual([
      {
        role: "user",
        content: [{ type: "text", text: "Make it blue.\n\nNo, green." }],
      },
    ]);
  });
});

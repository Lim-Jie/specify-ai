import { describe, expect, it } from "vitest";

import { toMessages } from "./transcript.js";

describe("toMessages", () => {
  const user = (id: string, text: string, at: number, until = at) =>
    ({ id, role: "user", text, at, until }) as const;

  it("makes one message of pieces that follow closely", () => {
    const messages = toMessages([
      user("a", "Change the color.", 1000, 2000),
      user("b", "Of a button.", 3000, 4000),
    ]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      id: "a",
      text: "Change the color of a button.",
    });
  });

  it("splits a turn that came as one text with wide gaps", () => {
    const [message] = toMessages([
      user("a", "Hello there, um, I.  Want to.  Um, wait.", 1000),
    ]);
    expect(message?.text).toBe("Hello there, um, I want to um, wait.");
  });

  it("starts a new message after a long pause, another speaker or a note", () => {
    const messages = toMessages([
      user("a", "One.", 1000),
      user("b", "Two.", 60_000),
      { id: "c", role: "assistant", text: "Yes.", at: 61_000 },
      { id: "d", role: "note", text: "Change sent.", at: 61_500 },
      { id: "e", role: "note", text: "Change sent.", at: 61_600 },
      { id: "f", role: "assistant", text: "Done.", at: 62_000 },
    ]);
    expect(messages.map(({ id }) => id)).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
    ]);
  });

  it("tells an answer once that was cut off and begun again", () => {
    const [message] = toMessages([
      { id: "a", role: "assistant", text: "That's", at: 1000 },
      { id: "b", role: "assistant", text: "That's where it is.", at: 2000 },
    ]);
    expect(message?.text).toBe("That's where it is.");
  });

  it("keeps an answer whole over the time it worked in between", () => {
    const messages = toMessages([
      { id: "a", role: "assistant", text: "Let me look.", at: 1000 },
      { id: "b", role: "assistant", text: "It is green now.", at: 15_000 },
    ]);
    expect(messages).toHaveLength(1);
  });

  it("keeps lines of an older session, which have no time, apart", () => {
    const messages = toMessages([
      { id: "a", role: "user", text: "One." },
      { id: "b", role: "user", text: "Two." },
    ]);
    expect(messages).toHaveLength(2);
  });
});

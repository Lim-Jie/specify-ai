import { tool } from "@anthropic-ai/claude-agent-sdk";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { asText, withHistory, withToolGuide } from "./grok-prompt.js";

describe("withToolGuide", () => {
  it("writes out each tool as it has to be called", () => {
    const click = tool(
      "click",
      "Clicks an element.",
      { ref: z.string(), twice: z.boolean().optional() },
      () => Promise.resolve({ content: [] }),
    );
    const prompt = withToolGuide("You are Specify.", [click]);
    expect(prompt.startsWith("You are Specify.\n")).toBe(true);
    expect(prompt).toContain("## page__click\nClicks an element.\n");
    expect(prompt).toContain('"required":["ref"]');
  });
});

describe("withHistory", () => {
  it("leaves the first message of all alone", () => {
    expect(withHistory("Hello", [])).toBe("Hello");
  });

  it("tells what was said before", () => {
    const prompt = withHistory("And now?", [
      { role: "user", text: "Make it blue." },
      { role: "assistant", text: "It is blue." },
    ]);
    expect(prompt).toContain("User: Make it blue.\nYou: It is blue.");
    expect(prompt.endsWith("Now:\nAnd now?")).toBe(true);
  });
});

describe("asText", () => {
  it.each(["/always-approve on", "  /context", "\n/compact"])(
    "keeps %j from being run as a command of the program",
    (typed) => {
      expect(asText(typed).trimStart().startsWith("/")).toBe(false);
      expect(asText(typed)).toContain(typed);
    },
  );

  it("leaves anything else as it is", () => {
    expect(asText("Open /about")).toBe("Open /about");
  });
});

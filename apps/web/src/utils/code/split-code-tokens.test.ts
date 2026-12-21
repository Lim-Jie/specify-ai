import { describe, expect, it } from "vitest";
import { splitCodeTokens } from "./split-code-tokens";

describe("splitCodeTokens", () => {
  it("names the command of a shell line, not its arguments", () => {
    expect(splitCodeTokens("docker compose up -d", "Shell")).toEqual([
      { text: "docker", kind: "name" },
      { text: " compose up -d", kind: "plain" },
    ]);
  });

  it("tells a quoted value from the attribute it belongs to", () => {
    expect(splitCodeTokens('  src="https://a.test/x.js"', "HTML")).toEqual([
      { text: "  src=", kind: "plain" },
      { text: '"https://a.test/x.js"', kind: "string" },
    ]);
  });

  it("names tags and keywords, and leaves a keyword inside quotes alone", () => {
    expect(splitCodeTokens('import { A } from "from"; <A />', "TSX")).toEqual([
      { text: "import", kind: "name" },
      { text: " { A } ", kind: "plain" },
      { text: "from", kind: "name" },
      { text: " ", kind: "plain" },
      { text: '"from"', kind: "string" },
      { text: "; ", kind: "plain" },
      { text: "<A", kind: "name" },
      { text: " />", kind: "plain" },
    ]);
  });

  it("loses no text", () => {
    const line = `</Specify> export 'one' "two" plain`;
    for (const language of [
      "HTML",
      "HTTP",
      "JavaScript",
      "Shell",
      "TSX",
      "URL",
    ] as const) {
      const tokens = splitCodeTokens(line, language);
      expect(tokens.map(({ text }) => text).join("")).toBe(line);
    }
  });

  it("has nothing to cut in an empty line", () => {
    expect(splitCodeTokens("", "TSX")).toEqual([]);
  });
});

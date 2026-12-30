import { AI_PROVIDERS } from "@workspace/voice-protocol";
import { describe, expect, it } from "vitest";
import { UpdateAiKeySchema } from "./update-ai-key.schema";

const KEY = `sk-ant-api03-${"a".repeat(80)}`;
const parse = (change: object) =>
  UpdateAiKeySchema.safeParse({
    organizationId: "org_1",
    provider: "anthropic",
    apiKey: KEY,
    baseUrl: "",
    model: "",
    ...change,
  });
const messageFor = (change: object) =>
  parse(change).error?.issues.map(({ message }) => message);

describe("UpdateAiKeySchema", () => {
  it("joins a key that was copied with a line break", () => {
    const apiKey = ` ${KEY.slice(0, 30)}\n${KEY.slice(30)} `;
    expect(parse({ apiKey }).data?.apiKey).toBe(KEY);
  });

  it("refuses a subscription token, saying what it is", () => {
    expect(messageFor({ apiKey: "sk-ant-oat01-abcdefghijklmnop" })).toEqual([
      expect.stringContaining("subscription token"),
    ]);
  });

  it("refuses an Admin API key, saying what it is", () => {
    expect(messageFor({ apiKey: "sk-ant-admin01-abcdef" })).toEqual([
      expect.stringContaining("Admin API key"),
    ]);
  });

  it.each(["sk-ant-usr01-", "sk-ant-svc01-"])(
    "accepts a personal or service account key such as %s",
    (start) => {
      expect(parse({ apiKey: `${start}${"a".repeat(80)}` }).success).toBe(true);
    },
  );

  it.each(["", "   ", "hello", "sk-proj-abcdef", `${KEY}${"a".repeat(500)}`])(
    "refuses %j as a key for Claude",
    (apiKey) => {
      expect(parse({ apiKey }).success).toBe(false);
    },
  );

  it("refuses a Claude key for every other provider", () => {
    for (const provider of AI_PROVIDERS) {
      expect(parse({ provider }).success).toBe(provider === "anthropic");
    }
  });

  it.each(["", "a key…", "ключ"])("refuses %j for OpenAI", (apiKey) => {
    expect(parse({ provider: "openai", apiKey }).success).toBe(false);
  });

  describe("an address of one's own", () => {
    const own = { provider: "custom", apiKey: "" };

    it.each([
      ["http://localhost:11434/v1", "http://localhost:11434/v1"],
      [" https://ai.example.com/v1/ ", "https://ai.example.com/v1"],
    ])("takes %j, without a key", (baseUrl, kept) => {
      expect(parse({ ...own, baseUrl }).data?.baseUrl).toBe(kept);
    });

    it.each([
      "",
      "localhost:11434",
      "file:///etc/passwd",
      "ftp://a.test",
      "http://user:secret@a.test/v1",
      "http://a.test/v1?key=1",
    ])("refuses %j", (baseUrl) => {
      expect(messageFor({ ...own, baseUrl })).toEqual([
        "Enter an address such as http://localhost:11434/v1.",
      ]);
    });

    it("refuses a model that is no model id", () => {
      const baseUrl = "http://localhost:11434/v1";
      expect(parse({ ...own, baseUrl, model: "llama3.2:1b" }).success).toBe(
        true,
      );
      expect(parse({ ...own, baseUrl, model: "a b" }).success).toBe(false);
    });
  });
});

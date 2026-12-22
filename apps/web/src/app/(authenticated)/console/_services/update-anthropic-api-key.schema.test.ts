import { describe, expect, it } from "vitest";
import { UpdateAnthropicApiKeySchema } from "./update-anthropic-api-key.schema";

const KEY = `sk-ant-api03-${"a".repeat(80)}`;
const parse = (apiKey: string) =>
  UpdateAnthropicApiKeySchema.safeParse({ organizationId: "org_1", apiKey });

describe("UpdateAnthropicApiKeySchema", () => {
  it("joins a key that was copied with a line break", () => {
    expect(parse(` ${KEY.slice(0, 30)}\n${KEY.slice(30)} `).data).toEqual({
      organizationId: "org_1",
      apiKey: KEY,
    });
  });

  it("refuses a subscription token, saying what it is", () => {
    expect(parse("sk-ant-oat01-abcdefghijklmnop").error?.issues).toEqual([
      expect.objectContaining({
        message: expect.stringMatching(/subscription token/),
      }),
    ]);
  });

  it.each([
    "",
    "   ",
    "sk-ant-admin01-abcdef",
    "hello",
    `${KEY}${"a".repeat(500)}`,
  ])("refuses %j", (apiKey) => {
    expect(parse(apiKey).success).toBe(false);
  });
});

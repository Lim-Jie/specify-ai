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

  it("refuses an Admin API key, saying what it is", () => {
    expect(parse("sk-ant-admin01-abcdef").error?.issues).toEqual([
      expect.objectContaining({
        message: expect.stringMatching(/Admin API key/),
      }),
    ]);
  });

  it.each([`sk-ant-usr01-${"a".repeat(80)}`, `sk-ant-svc01-${"a".repeat(80)}`])(
    "accepts a personal or service account key such as %j",
    (apiKey) => {
      expect(parse(apiKey).data?.apiKey).toBe(apiKey);
    },
  );

  it.each(["", "   ", "hello", "sk-proj-abcdef", `${KEY}${"a".repeat(500)}`])(
    "refuses %j",
    (apiKey) => {
      expect(parse(apiKey).success).toBe(false);
    },
  );
});

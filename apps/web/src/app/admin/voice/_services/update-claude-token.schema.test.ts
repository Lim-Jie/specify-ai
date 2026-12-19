import { describe, expect, it } from "vitest";
import { UpdateClaudeTokenSchema } from "./update-claude-token.schema";

const TOKEN = "sk-ant-oat01-abcdefghijklmnopqrstuvwxyz";

describe("UpdateClaudeTokenSchema", () => {
  it("joins a token that the terminal wrapped", () => {
    expect(
      UpdateClaudeTokenSchema.parse({
        token: ` ${TOKEN.slice(0, 20)}\n${TOKEN.slice(20)} `,
      }),
    ).toEqual({ token: TOKEN });
  });

  it.each(["", "sk-ant-oat01", `sk-ant-api03-${"a".repeat(80)}`])(
    "refuses %j",
    (token) => {
      expect(UpdateClaudeTokenSchema.safeParse({ token }).success).toBe(false);
    },
  );
});

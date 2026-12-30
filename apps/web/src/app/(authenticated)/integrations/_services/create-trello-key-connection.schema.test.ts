import { describe, expect, it } from "vitest";
import { CreateTrelloKeyConnectionSchema } from "./create-trello-key-connection.schema";

const API_KEY = "0123456789abcdef".repeat(2);
const SECRET = "0123456789abcdef".repeat(4);
const TOKEN = `ATTA${"fake".repeat(18)}`;

function problems(input: { apiKey: string; token: string }) {
  const result = CreateTrelloKeyConnectionSchema.safeParse(input);
  return result.error?.issues.map(({ path, message }) => ({
    field: path[0],
    message,
  }));
}

describe("CreateTrelloKeyConnectionSchema", () => {
  it("takes the spaces and line breaks out of what was copied", () => {
    expect(
      CreateTrelloKeyConnectionSchema.parse({
        apiKey: ` ${API_KEY}\n`,
        token: `${TOKEN.slice(0, 20)}\n${TOKEN.slice(20)} `,
      }),
    ).toEqual({ apiKey: API_KEY, token: TOKEN });
  });

  it("accepts a token of 64 hexadecimal digits, which older ones are", () => {
    expect(problems({ apiKey: API_KEY, token: SECRET })).toBeUndefined();
  });

  it.each([
    { apiKey: "", message: "Paste the API key." },
    {
      apiKey: TOKEN,
      message:
        "This is a token. Paste it in the Token field, and the API key here.",
    },
    {
      apiKey: SECRET,
      message:
        "This looks like the secret. The API key is the shorter value above it.",
    },
    {
      apiKey: 'abc", oauth_token="def',
      message: "An API key has letters and digits only. Copy it again.",
    },
  ])("says what is wrong with the key: $message", ({ apiKey, message }) => {
    expect(problems({ apiKey, token: "abc123" })).toEqual([
      { field: "apiKey", message },
    ]);
  });

  it.each([
    { token: "", message: "Paste the token." },
    {
      token: "abc-def",
      message: "A token has letters and digits only. Copy it again.",
    },
    {
      token: API_KEY,
      message: "This is the API key again. Paste the token Trello shows.",
    },
  ])("says what is wrong with the token: $message", ({ token, message }) => {
    expect(problems({ apiKey: API_KEY, token })).toEqual([
      { field: "token", message },
    ]);
  });
});

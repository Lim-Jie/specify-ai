import { z } from "zod";

// Trello's own names for the values, which sit next to each other on its page:
// a key, a longer secret, and a token that starts with ATTA.
const TOKEN_PREFIX = "ATTA";
const SECRET_FORMAT = /^[0-9a-f]{64}$/i;
const LETTERS_AND_DIGITS = /^[A-Za-z0-9]+$/;
const MAX_LENGTH = 512;

function describeKeyProblem(value: string) {
  if (value === "") return "Paste the API key.";
  if (value.startsWith(TOKEN_PREFIX)) {
    return "This is a token. Paste it in the Token field, and the API key here.";
  }
  if (SECRET_FORMAT.test(value)) {
    return "This looks like the secret. The API key is the shorter value above it.";
  }
  return describeFormatProblem(value, "An API key");
}

function describeFormatProblem(value: string, subject: string) {
  return LETTERS_AND_DIGITS.test(value) && value.length <= MAX_LENGTH
    ? null
    : `${subject} has letters and digits only. Copy it again.`;
}

// A copied value can carry a space or a line break.
const pasted = z.string().transform((value) => value.replace(/\s+/g, ""));

export const CreateTrelloKeyConnectionSchema = z
  .object({
    apiKey: pasted.superRefine((value, ctx) => {
      const message = describeKeyProblem(value);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
    token: pasted.superRefine((value, ctx) => {
      const message =
        value === ""
          ? "Paste the token."
          : describeFormatProblem(value, "A token");
      if (message) ctx.addIssue({ code: "custom", message });
    }),
  })
  .superRefine(({ apiKey, token }, ctx) => {
    if (apiKey !== token) return;
    ctx.addIssue({
      code: "custom",
      path: ["token"],
      message: "This is the API key again. Paste the token Trello shows.",
    });
  });

export type CreateTrelloKeyConnectionInput = z.infer<
  typeof CreateTrelloKeyConnectionSchema
>;

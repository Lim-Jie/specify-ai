import { z } from "zod";

function describeKeyProblem(value: string) {
  if (value === "") return "Paste your API key.";
  if (value.length > 500) return "This is too long to be an API key.";
  // It travels in a request header, which takes nothing else.
  if (!/^[\x21-\x7e]+$/.test(value)) {
    return "This holds characters that are not part of an API key.";
  }
  return null;
}

// A key copied from a terminal or a password manager can carry a line break.
export const AddLinearApiKeySchema = z.object({
  apiKey: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .superRefine((value, ctx) => {
      const message = describeKeyProblem(value);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
});

export type AddLinearApiKeyInput = z.infer<typeof AddLinearApiKeySchema>;

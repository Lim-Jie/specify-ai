import z from "zod";

function describeKeyProblem(value: string) {
  if (value === "") return "Paste your API key.";
  if (value.startsWith("sk-ant-oat")) {
    return "This is a Claude subscription token. Paste an API key from the Claude Console.";
  }
  if (!value.startsWith("sk-ant-api")) {
    return "An Anthropic API key starts with sk-ant-api.";
  }
  if (value.length > 500) return "This is too long to be an API key.";
  return null;
}

// A key copied from a terminal or a password manager can carry a line break.
export const UpdateAnthropicApiKeySchema = z.object({
  organizationId: z.string(),
  apiKey: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .superRefine((value, ctx) => {
      const message = describeKeyProblem(value);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
});

export type UpdateAnthropicApiKeyInput = z.infer<
  typeof UpdateAnthropicApiKeySchema
>;

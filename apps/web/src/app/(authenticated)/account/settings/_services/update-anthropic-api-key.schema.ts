import z from "zod";

function describeKeyProblem(value: string) {
  if (value === "") return "Paste your API key.";
  if (value.startsWith("sk-ant-oat")) {
    return "This is a Claude subscription token. Paste an API key from the Claude Console.";
  }
  // Personal and service account keys may not start with sk-ant-api, so any
  // other Claude key is accepted. An Admin API key cannot call Claude.
  if (value.startsWith("sk-ant-admin")) {
    return "This is an Admin API key. Paste an API key from the Claude Console.";
  }
  if (!value.startsWith("sk-ant-")) {
    return "A Claude API key starts with sk-ant-.";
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

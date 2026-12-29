import {
  type AiProvider,
  AiProviderSchema,
  ModelIdSchema,
} from "@workspace/voice-protocol";
import z from "zod";

const MOST_CHARACTERS = 500;

/** What is wrong with a key by its looks alone, or null. */
function describeKeyProblem(provider: AiProvider, value: string) {
  if (value === "") {
    return provider === "custom" ? null : "Paste your API key.";
  }
  if (value.length > MOST_CHARACTERS) {
    return "This is too long to be an API key.";
  }
  if (!/^[\x21-\x7e]+$/.test(value)) {
    return "An API key has no such characters. Copy it again.";
  }
  if (provider === "anthropic") return describeClaudeKeyProblem(value);
  if (value.startsWith("sk-ant-")) {
    return "This is a Claude API key. Choose Anthropic as the provider.";
  }
  return null;
}

function describeClaudeKeyProblem(value: string) {
  if (value.startsWith("sk-ant-oat")) {
    return "This is a Claude subscription token. Paste an API key from the Claude Console.";
  }
  // Personal and service account keys may not start with sk-ant-api, so any
  // other Claude key is accepted. An Admin API key cannot call Claude.
  if (value.startsWith("sk-ant-admin")) {
    return "This is an Admin API key. Paste an API key from the Claude Console.";
  }
  return value.startsWith("sk-ant-")
    ? null
    : "A Claude API key starts with sk-ant-.";
}

function isApiAddress(value: string) {
  if (!URL.canParse(value)) return false;
  const { protocol, username, password, search, hash } = new URL(value);
  return (
    ["http:", "https:"].includes(protocol) &&
    [username, password, search, hash].every((part) => part === "")
  );
}

export const UpdateAiKeySchema = z
  .object({
    organizationId: z.string(),
    provider: AiProviderSchema,
    // A key copied from a terminal or a password manager can carry a line break.
    apiKey: z.string().transform((value) => value.replace(/\s+/g, "")),
    /** Of an address of one's own, and ignored for every other provider. */
    baseUrl: z
      .string()
      .max(MOST_CHARACTERS)
      .transform((value) => value.trim().replace(/\/+$/, "")),
    /** For an address that lists no models. Empty takes the first of its list. */
    model: z.union([z.literal(""), ModelIdSchema]),
  })
  .superRefine(({ provider, apiKey, baseUrl }, ctx) => {
    const message = describeKeyProblem(provider, apiKey);
    if (message) ctx.addIssue({ code: "custom", message, path: ["apiKey"] });
    if (provider === "custom" && !isApiAddress(baseUrl)) {
      ctx.addIssue({
        code: "custom",
        message: "Enter an address such as http://localhost:11434/v1.",
        path: ["baseUrl"],
      });
    }
  });

export type UpdateAiKeyInput = z.infer<typeof UpdateAiKeySchema>;

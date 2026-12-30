import { SpeechProviderSchema } from "@workspace/voice-protocol";
import z from "zod";

export const UpdateSpeechKeySchema = z.object({
  organizationId: z.string(),
  provider: SpeechProviderSchema,
  // A key copied from a terminal or a password manager can carry a line break.
  apiKey: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .pipe(
      z
        .string()
        .min(1, "Paste your API key.")
        .max(500, "This is too long to be an API key.")
        .regex(
          /^[\x21-\x7e]+$/,
          "An API key has no such characters. Copy it again.",
        ),
    ),
  /** Of a Soniox project, and ignored for every other provider. */
  region: z.enum(["us", "eu", "jp", "in"]),
});

export type UpdateSpeechKeyInput = z.infer<typeof UpdateSpeechKeySchema>;

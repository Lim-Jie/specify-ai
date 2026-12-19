import { z } from "zod";

// A token copied from a terminal can carry the line break it was wrapped at.
export const UpdateClaudeTokenSchema = z.object({
  token: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .pipe(
      z
        .string()
        .min(20, "Paste the whole token.")
        .max(1000, "This is too long to be a token.")
        .refine((value) => !value.startsWith("sk-ant-api"), {
          message:
            "This is an API key. Paste the token that claude setup-token prints.",
        }),
    ),
});

export type UpdateClaudeTokenInput = z.infer<typeof UpdateClaudeTokenSchema>;

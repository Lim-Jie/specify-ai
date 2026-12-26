import { z } from "zod";

export const CreateGitHubAppManifestSchema = z.object({
  /** Empty for the person's own account. */
  gitHubOrganization: z
    .string()
    .trim()
    .regex(
      /^$|^[a-z\d](?:-?[a-z\d]){0,38}$/i,
      "Enter the organization's name as its GitHub address shows it.",
    ),
});

export type CreateGitHubAppManifestInput = z.infer<
  typeof CreateGitHubAppManifestSchema
>;

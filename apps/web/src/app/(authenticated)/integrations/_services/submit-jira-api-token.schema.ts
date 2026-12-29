import z from "zod";

const SITE_HOST = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.atlassian\.net$/;

/**
 * The host of a Jira Cloud site from its address or from any page of it, or null
 * for every other address. Requests go to an address built from this host, so
 * nothing else of what was typed can steer them.
 */
function readSiteHost(address: string): string | null {
  const text = address.includes("://") ? address : `https://${address}`;
  if (!URL.canParse(text)) return null;

  const { protocol, username, password, port, hostname } = new URL(text);
  const isPlain = protocol === "https:" && !username && !password && !port;
  return isPlain && SITE_HOST.test(hostname) ? hostname : null;
}

export const SubmitJiraApiTokenSchema = z.object({
  /** Any address of the site when typed, only its host once parsed. */
  siteAddress: z
    .string()
    .trim()
    .max(2000, "This address is too long.")
    .transform((value, ctx) => {
      const host = readSiteHost(value);
      if (!host) {
        ctx.addIssue({
          code: "custom",
          message:
            "Enter the address of your Jira Cloud site, such as acme.atlassian.net.",
        });
        return z.NEVER;
      }
      return host;
    }),
  email: z
    .string()
    .trim()
    .max(254, "This email address is too long.")
    .pipe(z.email("Enter the email address of the Atlassian account.")),
  // A token copied from a password manager can carry a line break.
  apiToken: z
    .string()
    .transform((value) => value.replace(/\s+/g, ""))
    .pipe(
      z
        .string()
        .min(1, "Paste the API token.")
        .max(1000, "This is too long to be an API token."),
    ),
});

export type SubmitJiraApiTokenInput = z.infer<typeof SubmitJiraApiTokenSchema>;

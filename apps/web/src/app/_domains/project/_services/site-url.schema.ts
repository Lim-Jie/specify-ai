import z from "zod";

import { normalizeSiteUrl } from "../_helpers/normalize-site-url";

/**
 * A user-provided address, kept as the site's origin: scheme, host and any
 * port, as entered. The transform rejects anything `normalizeSiteUrl` cannot
 * keep, so a parsed value is always an http(s) origin of a valid domain or of
 * localhost.
 */
export const SiteUrlSchema = z
  .string()
  .trim()
  .min(1, "Address is required.")
  .transform((value, ctx) => {
    const siteUrl = normalizeSiteUrl(value);
    if (!siteUrl) {
      ctx.addIssue({
        code: "custom",
        message: "Enter the site's address (e.g. https://example.com).",
      });
      return z.NEVER;
    }
    return siteUrl;
  });

export type SiteUrlInput = z.infer<typeof SiteUrlSchema>;

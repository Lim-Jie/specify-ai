import z from "zod";

import { normalizeDomain } from "../_helpers/normalize-domain";

const LOCALHOST_REGEX = /^(?:https?:\/\/)?localhost(?::\d+)?\/?$/i;

/**
 * A user-provided domain or URL, reduced to a bare hostname.
 *
 * The transform rejects anything `normalizeDomain` cannot reduce, so a parsed
 * value is always a valid hostname with no scheme, port, path or `www.`.
 * `localhost` is the one name without a dot it accepts.
 */
export const DomainSchema = z
  .string()
  .trim()
  .min(1, "Domain is required")
  .transform((value, ctx) => {
    // Localhost origins always match, so a Project for a site that only runs
    // on the developer's machine can say so.
    if (LOCALHOST_REGEX.test(value)) return "localhost";

    const normalized = normalizeDomain(value);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid domain (e.g. example.com).",
      });
      return z.NEVER;
    }
    return normalized;
  });

export type DomainInput = z.infer<typeof DomainSchema>;

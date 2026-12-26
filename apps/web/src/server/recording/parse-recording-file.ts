import { RECORDING_MAX_DECOMPRESSED_BYTES } from "@/app/_domains/feedback";
import {
  createServerRedactor,
  isSecretInWords,
  redactUrl,
  withoutPageSecrets,
} from "@workspace/widget-core";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { z } from "zod";

const gunzipAsync = promisify(gunzip);

// rrweb's event for a page that loads or is resized, which gives its address.
const META = 4;
const PageEventSchema = z.looseObject({
  type: z.literal(META),
  data: z.looseObject({ href: z.string() }),
});

// A browser writes no quote and no backslash in an address.
const HREF = /"href":"([^"\\]+)"/g;
// Past what a person visits, so a crafted file cannot name a million.
const MAX_LEARNED = 10_000;

const readSite = (address: string) => /^\w+:\/\/[^/?#]*/.exec(address)?.[0];

/** The events with the secrets of their site's addresses hidden. */
function parseEvents(json: string, pageUrl?: string) {
  let events: unknown = JSON.parse(json);
  const pages = new Set<string>();
  for (const event of Array.isArray(events) ? events : []) {
    const page = PageEventSchema.safeParse(event);
    if (page.success) pages.add(page.data.data.href);
  }
  if (pageUrl) pages.add(pageUrl);

  // A site that shows another page without a load names it in its links only.
  const sites = new Set([...pages].map(readSite));
  const links = new Set<string>();
  const safeJson = json.replace(HREF, (pair, href: string) => {
    if (!sites.has(readSite(href))) return pair;
    links.add(href);
    return `"href":"${redactUrl(href)}"`;
  });

  const secrets = createServerRedactor();
  // It remembers the latest ones, and a page matters more than a link. A link
  // may well name an email address or a word that the page needs.
  for (const link of [...links].slice(-MAX_LEARNED)) {
    secrets.learn(link, isSecretInWords);
  }
  for (const page of [...pages].slice(-MAX_LEARNED)) secrets.learn(page);

  if (safeJson !== json) events = JSON.parse(safeJson);
  const content = withoutPageSecrets(events, secrets.redactor());
  return { content, hadSecrets: safeJson !== json || content !== events };
}

/**
 * What a Recording file holds, with the secrets of its site's addresses hidden:
 * in the links, and wherever a page repeats them. `pageUrl` is one more page to
 * hide them of. Never throws: a file it cannot read answers with the reason.
 */
export async function parseRecordingFile(file: Buffer, pageUrl?: string) {
  let json: string;
  try {
    // zlib stops inflating as soon as the output passes the bound.
    const inflated = await gunzipAsync(file, {
      maxOutputLength: RECORDING_MAX_DECOMPRESSED_BYTES,
    });
    json = inflated.toString("utf8");
  } catch (error) {
    return {
      parsed: false as const,
      reason:
        error instanceof RangeError
          ? ("too-large" as const)
          : ("not-gzip" as const),
    };
  }

  try {
    return { parsed: true as const, ...parseEvents(json, pageUrl) };
  } catch {
    // No JSON, or JSON that nests until the stack ends.
    return { parsed: false as const, reason: "invalid-events" as const };
  }
}

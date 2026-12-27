import { RECORDING_MAX_DECOMPRESSED_BYTES } from "@/app/_domains/feedback";
import {
  createServerRedactor,
  isSecretInWords,
  mapTexts,
  redactUrl,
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

// Where an element, or a Meta event, names a page to go to.
const PAGE_NAMES = new Set(["href", "action", "formaction"]);
// Of all addresses of one file together. Past what a site writes, so a crafted
// file cannot keep the server busy.
const MAX_ADDRESSES_LENGTH = 5_000_000;

// Objects and lists of one file together, counted by their opening character, so
// one inside a text counts too. A page's elements take over 20 bytes for each, so
// a real file at its size limit stays below.
const MAX_CONTAINERS = 4_000_000;
const OPENING_BRACE = "{".charCodeAt(0);
const OPENING_BRACKET = "[".charCodeAt(0);

function hasTooManyContainers(json: Buffer) {
  let count = 0;
  // By index: the iterator of a Buffer is several times slower.
  for (let at = 0; at < json.length; at += 1) {
    const byte = json[at];
    if (byte === OPENING_BRACE || byte === OPENING_BRACKET) count += 1;
  }
  return count > MAX_CONTAINERS;
}

const readSite = (address: string) => /^\w+:\/\/[^/?#]*/.exec(address)?.[0];
// Of the same site too: `/reset?token=…`, but neither `//other.site` nor `data:`.
const isRelative = (address: string) => /^(?!\/\/)[^:?#]*[?#]/.test(address);

function readPages(events: unknown, pageUrl?: string) {
  const pages = new Set<string>();
  const items: unknown[] = Array.isArray(events) ? events : [];
  for (const event of items) {
    // Asked first: there may be millions of events, and few are of a page.
    if ((event as { type?: unknown } | null)?.type !== META) continue;
    const page = PageEventSchema.safeParse(event);
    if (page.success) pages.add(page.data.data.href);
  }
  if (pageUrl) pages.add(pageUrl);
  return [...pages];
}

/** The events with the secrets of their site's addresses hidden. */
function hideInEvents(events: unknown, pageUrl?: string) {
  let left = MAX_ADDRESSES_LENGTH;
  const isWithinBound = (address: string) => {
    if (address.length > left) return false;
    left -= address.length;
    return true;
  };

  const pages = readPages(events, pageUrl);
  // The latest are the ones the redactor remembers.
  const known = [...pages].reverse().filter(isWithinBound).reverse();

  // A site that shows another page without a load names it in its links only.
  const sites = new Set(pages.map(readSite));
  const links = new Map<string, string>();
  const secrets = createServerRedactor();
  const safe = mapTexts(events, (text, name) => {
    if (!PAGE_NAMES.has(name)) return text;
    if (!isRelative(text) && !sites.has(readSite(text))) return text;
    const hidden = links.get(text);
    if (hidden !== undefined) return hidden;
    const isRead = isWithinBound(text);
    const link = isRead ? redactUrl(text) : text.replace(/[?#].*/s, "");
    links.set(text, link);
    // It may well name an email address, or a word that the page needs.
    if (isRead && link !== text) secrets.learn(text, isSecretInWords);
    return link;
  });

  // Last: a page matters more than a link.
  for (const page of known) secrets.learn(page);
  const redact = secrets.redactor();
  return redact ? mapTexts(safe, redact) : safe;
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
    if (hasTooManyContainers(inflated)) {
      return { parsed: false as const, reason: "too-large" as const };
    }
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
    const events: unknown = JSON.parse(json);
    const content = hideInEvents(events, pageUrl);
    return { parsed: true as const, content, hadSecrets: content !== events };
  } catch {
    // No JSON, or JSON that nests until the stack ends.
    return { parsed: false as const, reason: "invalid-events" as const };
  }
}

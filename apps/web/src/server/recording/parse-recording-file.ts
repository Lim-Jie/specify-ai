import { RECORDING_MAX_DECOMPRESSED_BYTES } from "@/app/_domains/feedback";
import {
  createAddressRedactor,
  withoutPageSecrets,
} from "@workspace/widget-core";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { z } from "zod";

const gunzipAsync = promisify(gunzip);

// rrweb's Meta event, which gives the address of the page it recorded.
const PageEventSchema = z.looseObject({
  type: z.literal(4),
  data: z.looseObject({ href: z.string() }),
});

/**
 * What a Recording file holds, with the secrets of its pages' addresses hidden
 * wherever the page repeats them. `pageUrl` is one more address to hide them
 * of. Never throws: a file it cannot read answers with the reason.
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

  let stored: unknown;
  try {
    stored = JSON.parse(json);
  } catch {
    return { parsed: false as const, reason: "invalid-events" as const };
  }

  const secrets = createAddressRedactor();
  if (pageUrl) secrets.learn(pageUrl);
  for (const event of Array.isArray(stored) ? stored : []) {
    const page = PageEventSchema.safeParse(event);
    if (page.success) secrets.learn(page.data.data.href);
  }
  const content = withoutPageSecrets(stored, secrets.redactor());
  return { parsed: true as const, content, hadSecrets: content !== stored };
}

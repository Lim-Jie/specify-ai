import { RECORDING_MAX_DECOMPRESSED_BYTES } from "@/app/_domains/feedback";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { hideRecordingSecrets } from "./hide-recording-secrets";

const PAGE = "https://client.test/invite?token=invite-secret-1";

function meta(href: string) {
  return { type: 4, timestamp: 1, data: { href, width: 1, height: 1 } };
}

function snapshot(...texts: string[]) {
  return { type: 2, timestamp: 2, data: { node: { texts } } };
}

async function hide(events: unknown, pageUrl?: string) {
  const file = await hideRecordingSecrets(
    gzipSync(JSON.stringify(events)),
    pageUrl,
  );
  return gunzipSync(file).toString();
}

describe("hideRecordingSecrets", () => {
  it("hides the secret of each page the Recording went through", async () => {
    const other = "https://client.test/reset?token=reset-secret-2";
    const events = await hide([
      meta(PAGE),
      snapshot(PAGE, "reset-secret-2"),
      meta(other),
      snapshot(other, "invite-secret-1"),
    ]);

    expect(events).not.toMatch(/(invite|reset)-secret/);
    expect(JSON.parse(events)).toHaveLength(4);
  });

  it("hides the secret of the page the Feedback was sent from", async () => {
    const events = [meta("https://client.test/"), snapshot("invite-secret-1")];

    expect(await hide(events)).toContain("invite-secret-1");
    expect(await hide(events, PAGE)).not.toContain("invite-secret-1");
  });

  it("gives the same file back when there is nothing to hide", async () => {
    const file = gzipSync(
      JSON.stringify([meta("https://client.test/search?page=2")]),
    );

    expect(await hideRecordingSecrets(file)).toBe(file);
  });

  it.each([
    ["not gzip", Buffer.from("[]")],
    ["not JSON", gzipSync("not json")],
    ["not a list of events", gzipSync('{"type":4}')],
    ["a list of something else", gzipSync('[null,4,"text",{"type":4}]')],
  ])("gives a file that is %s back as it is", async (_, file) => {
    expect(await hideRecordingSecrets(file)).toBe(file);
  });

  it("keeps nothing of a file too large to be read", async () => {
    const file = gzipSync(Buffer.alloc(RECORDING_MAX_DECOMPRESSED_BYTES + 1));

    expect(await hideRecordingSecrets(file)).toHaveLength(0);
  });
});

import { RECORDING_MAX_DECOMPRESSED_BYTES } from "@/app/_domains/feedback";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { hideRecordingSecrets } from "./hide-recording-secrets";

const PAGE = "https://client.test/invite?token=invite-secret-1";

function meta(href: string) {
  return { type: 4, timestamp: 1, data: { href, width: 1, height: 1 } };
}

function snapshot(...texts: unknown[]) {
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

  it("hides them in the links to other pages of the site", async () => {
    // As a site leaves them that shows another page without a load.
    const link = (href: string) => ({
      type: 3,
      data: { attributes: { href } },
    });
    const events = await hide([
      meta("https://client.test/"),
      link("https://client.test/invite?token=abc#top"),
      { type: 3, data: { attributes: { action: "/accept?token=abc" } } },
      link("https://client.test/reset?token=reset-secret-2"),
      snapshot("reset-secret-2", "required"),
      link("https://client.test/login?auth=required"),
      link("https://other.test/?token=other-secret-3"),
    ]);

    expect(events).toContain("https://client.test/invite?token=%5B");
    expect(events).toContain("/accept?token=%5B");
    expect(events).not.toMatch(/token=abc|reset-secret/);
    // A word of the page, and the link of another site.
    expect(events).toContain('"required"');
    expect(events).toContain("https://other.test/?token=other-secret-3");
  });

  it("hides them in the path of a page and of its links", async () => {
    const link = (href: string) => ({
      type: 3,
      data: { attributes: { href } },
    });
    const events = await hide([
      meta("https://client.test/invite/c4ca4238a0b923820dcc"),
      link("https://client.test/reset/eccbc87e4b5ce2fe2830"),
      link("/activate/a87ff679a2f3e71d9181"),
      snapshot("c4ca4238a0b923820dcc", "eccbc87e4b5ce2fe2830"),
      link("https://client.test/orders/8f14e45fceea167a5a36"),
    ]);

    expect(events).toContain("https://client.test/invite/%5Bredacted%5D");
    expect(events).not.toMatch(/c4ca4238|eccbc87e|a87ff679/);
    expect(events).toContain("/orders/8f14e45fceea167a5a36");
  });

  it("hides them however the file writes its JSON", async () => {
    const link =
      '{"type":3,"data":{"href":"https:\\/\\/client.test\\/?token=abc"}}';
    const file = gzipSync(
      `[ ${JSON.stringify(meta(PAGE), null, 2)}, ${link} ]`,
    );

    const events = gunzipSync(await hideRecordingSecrets(file)).toString();
    expect(events).not.toMatch(/invite-secret|token=abc/);
  });

  it("knows the secret of its page among many links that have one", async () => {
    const link = (href: string) => ({
      type: 3,
      data: { attributes: { href } },
    });
    const token = `page-secret-${"x".repeat(900)}`;
    const events = await hide([
      meta(`https://client.test/invite?token=${token}`),
      ...Array.from({ length: 300 }, (_, i) =>
        link(`https://client.test/file?signature=${i}-${"y".repeat(900)}`),
      ),
      snapshot(token),
    ]);

    expect(events).not.toContain("page-secret");
  });

  it("hides them in more pages than it can look for", async () => {
    const pages = Array.from({ length: 300 }, (_, page) =>
      meta(`https://client.test/?token=rolling-secret-${page}`),
    );

    expect(await hide(pages)).not.toContain("rolling-secret");
  });

  it("hides the secret of the page the Recording was started on", async () => {
    const events = [meta("https://client.test/"), snapshot("invite-secret-1")];

    expect(await hide(events)).toContain("invite-secret-1");
    expect(await hide(events, PAGE)).not.toContain("invite-secret-1");
  });

  it("keeps the site alone of a link past what it reads", async () => {
    const link = `${"/x".repeat(2_600_000)}/invite/link-secret-12`;
    const json = await hide([
      meta(PAGE),
      { href: `https://client.test${link}` },
      { href: link },
    ]);
    expect(json).toContain('{"href":"https://client.test"},{"href":""}');
  });

  it("gives the same file back when there is nothing to hide", async () => {
    const file = gzipSync(
      JSON.stringify([meta("https://client.test/search?page=2")]),
    );

    expect(await hideRecordingSecrets(file)).toBe(file);
  });

  it.each([
    ["no list of events", gzipSync('{"type":4}')],
    ["a list of something else", gzipSync('[null,4,"text",{"type":4}]')],
  ])("gives a file that is %s back as it is", async (_, file) => {
    expect(await hideRecordingSecrets(file)).toBe(file);
  });

  it.each([
    ["not gzip", Buffer.from(JSON.stringify([meta(PAGE)]))],
    ["cut short", gzipSync(JSON.stringify([meta(PAGE)])).subarray(0, -9)],
    ["not JSON", gzipSync(`[{"href":"${PAGE}"`)],
    ["too large", gzipSync(Buffer.alloc(RECORDING_MAX_DECOMPRESSED_BYTES + 1))],
    [
      "nested without end",
      gzipSync(`[${"[".repeat(1e6)}"${PAGE}"${"]".repeat(1e6)}]`),
    ],
    [
      "nested without end below a link",
      gzipSync(
        `[${JSON.stringify(meta("https://client.test/a&token=abc"))},{"href":"https://client.test/b&token=abc"},${"[".repeat(7000)}${"]".repeat(7000)}]`,
      ),
    ],
    [
      "broken in its address",
      gzipSync(JSON.stringify([meta(`${PAGE}\ud800`)])),
    ],
  ])("keeps nothing of a file that is %s", async (_, file) => {
    expect(await hideRecordingSecrets(file, PAGE)).toHaveLength(0);
  });

  // Made to keep the server busy, or to end it: a file of a few kilobytes does.
  it.each([
    ["has millions of events", Array.from({ length: 2_000_000 }, () => 0)],
    [
      "has a page of millions of parts",
      [meta(`https://client.test/${"?#".repeat(2_000_000)}`)],
    ],
    [
      "names many pages",
      Array.from({ length: 50_000 }, (_, page) =>
        meta(`https://client.test/?token=rolling-secret-${page}`),
      ),
    ],
    [
      "holds many short texts",
      [
        ...Array.from({ length: 300 }, (_, page) =>
          meta(`https://client.test/?token=rolling-secret-${page}`),
        ),
        snapshot(Array.from({ length: 200_000 }, (_, id) => `text ${id}`)),
      ],
    ],
    [
      "repeats most of its secret",
      [
        meta(
          `https://client.test/?token=${"a".repeat(30_000)}b${"a".repeat(30_000)}`,
        ),
        snapshot("a".repeat(2_000_000)),
      ],
    ],
  ])("reads a file in time that %s", async (_, events) => {
    expect(await hide(events)).not.toContain("rolling-secret");
  });
});

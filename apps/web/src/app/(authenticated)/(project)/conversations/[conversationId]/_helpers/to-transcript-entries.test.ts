import { describe, expect, it } from "vitest";
import { toTranscriptEntries } from "./to-transcript-entries";

// Local times: the marks follow the reader's own days.
const MONDAY_LATE = new Date(2026, 11, 14, 23, 58);
const TUESDAY_EARLY = new Date(2026, 11, 15, 0, 3);

function message(id: string, at: Date, pageUrl: string | null = null) {
  return { id, role: "user", text: "Hello.", at, pageUrl };
}

function tool(
  id: string,
  text = "Scrolled down",
  at = MONDAY_LATE,
  pageUrl: string | null = null,
) {
  return { id, role: "tool", text, at, pageUrl };
}

function keysOf(entries: { key: string }[]) {
  return entries.map(({ key }) => key);
}

describe("toTranscriptEntries", () => {
  it("marks the page once, then only when it changes", () => {
    const entries = toTranscriptEntries([
      message("1", MONDAY_LATE, "https://client.test/shop?sort=new"),
      message("2", MONDAY_LATE, "https://client.test/shop?sort=new"),
      message("3", MONDAY_LATE),
      message("4", MONDAY_LATE, "https://client.test/cart"),
    ]);

    expect(keysOf(entries)).toEqual(["page-1", "1", "2", "3", "page-4", "4"]);
    expect(entries[0]).toMatchObject({ kind: "page", path: "/shop?sort=new" });
  });

  it("marks a new day, and not the first one", () => {
    const entries = toTranscriptEntries([
      message("1", MONDAY_LATE),
      message("2", TUESDAY_EARLY),
    ]);

    expect(keysOf(entries)).toEqual(["1", "day-2", "2"]);
  });

  it("keeps an address it cannot read as it is", () => {
    const entries = toTranscriptEntries([message("1", MONDAY_LATE, "shop")]);

    expect(entries[0]).toMatchObject({ kind: "page", path: "shop" });
  });

  it("folds each run of tools into one log, between the messages", () => {
    const entries = toTranscriptEntries([
      tool("1"),
      message("2", MONDAY_LATE),
      tool("3"),
      tool("4"),
      message("5", MONDAY_LATE),
    ]);

    expect(keysOf(entries)).toEqual(["log-1", "2", "log-3", "5"]);
    expect(entries[0]).toMatchObject({ kind: "toolLog", toolCount: 1 });
    expect(entries[2]).toMatchObject({
      toolCount: 2,
      failedCount: 0,
      lines: [{ key: "3" }, { key: "4" }],
    });
  });

  it("counts the tools that did not work", () => {
    const [entry] = toTranscriptEntries([
      tool("1", "Failed: timeout. The page was too slow."),
      tool("2", "Developer: Failed: not_found. It is not there."),
      tool("3", "Refused: There is no draft to send."),
      tool("4", 'Highlighted "Failed: no payment"'),
    ]);

    expect(entry).toMatchObject({ toolCount: 4, failedCount: 3 });
  });

  it("marks a page and a day reached inside a log there, and again after it", () => {
    const shop = "https://client.test/shop";
    const cart = "https://client.test/cart";
    const entries = toTranscriptEntries([
      message("1", MONDAY_LATE, shop),
      tool("2", "Read the shop", MONDAY_LATE, shop),
      tool("3", "Read the cart", TUESDAY_EARLY, cart),
      message("4", TUESDAY_EARLY, cart),
    ]);

    expect(keysOf(entries)).toEqual([
      "page-1",
      "1",
      "log-2",
      "day-4",
      "page-4",
      "4",
    ]);
    expect(entries[2]).toMatchObject({
      lines: [{ key: "2" }, { key: "day-3" }, { key: "page-3" }, { key: "3" }],
    });
  });
});

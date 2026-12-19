import { describe, expect, it } from "vitest";
import { toTranscriptEntries } from "./to-transcript-entries";

function message(id: string, at: Date, pageUrl: string | null = null) {
  return { id, at, pageUrl };
}

// Local times: the marks follow the reader's own days.
const MONDAY_LATE = new Date(2026, 11, 14, 23, 58);
const TUESDAY_EARLY = new Date(2026, 11, 15, 0, 3);

describe("toTranscriptEntries", () => {
  it("marks the page once, then only when it changes", () => {
    const entries = toTranscriptEntries([
      message("1", MONDAY_LATE, "https://client.test/shop?sort=new"),
      message("2", MONDAY_LATE, "https://client.test/shop?sort=new"),
      message("3", MONDAY_LATE),
      message("4", MONDAY_LATE, "https://client.test/cart"),
    ]);

    expect(entries.map(({ key }) => key)).toEqual([
      "page-1",
      "1",
      "2",
      "3",
      "page-4",
      "4",
    ]);
    expect(entries[0]).toMatchObject({ kind: "page", path: "/shop?sort=new" });
  });

  it("marks a new day, and not the first one", () => {
    const entries = toTranscriptEntries([
      message("1", MONDAY_LATE),
      message("2", TUESDAY_EARLY),
    ]);

    expect(entries.map(({ key }) => key)).toEqual(["1", "day-2", "2"]);
  });

  it("keeps an address it cannot read as it is", () => {
    const entries = toTranscriptEntries([message("1", MONDAY_LATE, "shop")]);

    expect(entries[0]).toMatchObject({ kind: "page", path: "shop" });
  });
});

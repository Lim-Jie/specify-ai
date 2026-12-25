import { DEFAULT_LABELS } from "@workspace/widget-core";
import type { FeedbackItem, FeedbackStatus } from "@workspace/widget-core";
import { describe, expect, it } from "vitest";

import { listedFeedback, pageOf, pagePath, rowLabel } from "./feedback-list.js";

function item(id: string, status: FeedbackStatus) {
  return { id, status } as FeedbackItem;
}

describe("listedFeedback", () => {
  const items = [
    item("new", "new"),
    item("approved", "approved"),
    item("partial", "partially_approved"),
    item("rejected", "rejected"),
    item("progress", "in_progress"),
    item("resolved", "resolved"),
    item("closed", "closed"),
  ];

  it("hides resolved and closed items by default, and shows every decision", () => {
    expect(listedFeedback(items, false).map(({ id }) => id)).toEqual([
      "new",
      "approved",
      "partial",
      "rejected",
      "progress",
    ]);
  });

  it("lists every item when resolved ones are shown", () => {
    expect(listedFeedback(items, true)).toEqual(items);
  });
});

describe("pageOf", () => {
  const items = Array.from({ length: 23 }, (_, index) =>
    item(String(index + 1), "new"),
  );
  const read = (count: number, wanted: number) => {
    const { items: shown, ...rest } = pageOf(items.slice(0, count), wanted);
    return { ...rest, ids: shown.map(({ id }) => id) };
  };

  it("shows ten items to a page, and what is left on the last one", () => {
    expect(read(23, 0)).toMatchObject({ index: 0, from: 0, isLast: false });
    expect(read(23, 0).ids).toHaveLength(10);
    expect(read(23, 2)).toEqual({
      index: 2,
      from: 20,
      isLast: true,
      ids: ["21", "22", "23"],
    });
  });

  it("falls back to the last page when items went away", () => {
    expect(read(20, 2)).toMatchObject({ index: 1, isLast: true });
    expect(read(0, 3)).toEqual({ index: 0, from: 0, isLast: true, ids: [] });
  });
});

describe("pagePath", () => {
  it("keeps the path and query of the page URL", () => {
    expect(pagePath("https://example.com/pricing?plan=pro#faq")).toBe(
      "/pricing?plan=pro",
    );
  });

  it("returns an unparsable value unchanged", () => {
    expect(pagePath("not a url")).toBe("not a url");
  });
});

describe("rowLabel", () => {
  const narrated = (comment: string, durationMs: number) =>
    ({ comment, narratedRecording: { durationMs } }) as FeedbackItem;

  it("shows the note of any Feedback that has one", () => {
    expect(
      rowLabel(narrated("The total is wrong.", 102_000), DEFAULT_LABELS),
    ).toBe("The total is wrong.");
    expect(rowLabel({ comment: "Typo" } as FeedbackItem, DEFAULT_LABELS)).toBe(
      "Typo",
    );
  });

  it("names a narrated Recording without a note by its rounded duration", () => {
    expect(rowLabel(narrated("", 101_600), DEFAULT_LABELS)).toBe(
      "Recording, 1 min 42 s",
    );
    expect(rowLabel(narrated("", 45_000), DEFAULT_LABELS)).toBe(
      "Recording, 45 s",
    );
  });

  it("uses the fallback label and duration format the labels give", () => {
    expect(
      rowLabel(narrated("", 90_000), {
        narratedDuration: (seconds) => `${seconds} secondes`,
        narratedFallbackTitle: (duration) => `Enregistrement, ${duration}`,
      }),
    ).toBe("Enregistrement, 90 secondes");
  });

  it("leaves an empty comment of any other Feedback as it is", () => {
    expect(
      rowLabel(
        { comment: "", narratedRecording: null } as FeedbackItem,
        DEFAULT_LABELS,
      ),
    ).toBe("");
  });
});

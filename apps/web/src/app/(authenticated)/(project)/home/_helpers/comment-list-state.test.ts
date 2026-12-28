import { describe, expect, it } from "vitest";
import {
  type CommentListState,
  getShownComments,
  toggleAllComments,
  toggleComment,
  unselectHidden,
} from "./comment-list-state";

const ids = Array.from({ length: 25 }, (_, index) => `comment_${index + 1}`);

function listState(
  selectedIds: string[],
  isExpanded = false,
): CommentListState {
  return { isExpanded, selectedIds: new Set(selectedIds) };
}

describe("getShownComments", () => {
  it("shows the first twenty until the list is opened", () => {
    expect(getShownComments(ids, false)).toEqual(ids.slice(0, 20));
    expect(getShownComments(ids, true)).toEqual(ids);
  });
});

describe("toggleComment", () => {
  it("selects a comment and unselects it again", () => {
    const selected = toggleComment(listState(["comment_1"]), "comment_2");
    expect([...selected.selectedIds]).toEqual(["comment_1", "comment_2"]);
    expect([...toggleComment(selected, "comment_1").selectedIds]).toEqual([
      "comment_2",
    ]);
  });
});

describe("toggleAllComments", () => {
  it("selects the comments behind Show all and opens the list", () => {
    const next = toggleAllComments(listState([]), ids);
    expect(next.selectedIds.size).toBe(25);
    expect(next.isExpanded).toBe(true);
    expect(getShownComments(ids, next.isExpanded)).toHaveLength(25);
  });

  it("selects the rest when only some are selected", () => {
    const next = toggleAllComments(listState(["comment_3"]), ids);
    expect([...next.selectedIds]).toEqual(ids);
  });

  it("unselects all when all are selected, and leaves the list open", () => {
    const next = toggleAllComments(listState(ids, true), ids);
    expect(next.selectedIds.size).toBe(0);
    expect(next.isExpanded).toBe(true);
  });
});

describe("unselectHidden", () => {
  it("drops the selected rows a filter or a search leaves out", () => {
    const next = unselectHidden(
      listState(["comment_1", "comment_2", "comment_3"]),
      ["comment_2", "comment_4"],
    );
    expect([...next.selectedIds]).toEqual(["comment_2"]);
  });

  it("does not bring them back when the filter is cleared", () => {
    const filtered = unselectHidden(listState(["comment_1", "comment_2"]), [
      "comment_2",
    ]);
    expect([...unselectHidden(filtered, ids).selectedIds]).toEqual([
      "comment_2",
    ]);
  });

  it("drops a row that a newer comment pushed behind Show all", () => {
    const shown = getShownComments(["comment_new", ...ids], false);
    const next = unselectHidden(listState(["comment_1", "comment_20"]), shown);
    expect([...next.selectedIds]).toEqual(["comment_1"]);
  });

  it("answers the same state when every selected row is on screen", () => {
    const state = listState(["comment_1"]);
    expect(unselectHidden(state, ids)).toBe(state);
  });
});

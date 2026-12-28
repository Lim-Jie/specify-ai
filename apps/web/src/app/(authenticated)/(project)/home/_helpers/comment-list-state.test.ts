import { describe, expect, it } from "vitest";
import {
  type CommentListState,
  getShownComments,
  selectCommentsByStatus,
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

describe("selectCommentsByStatus", () => {
  // Every fifth one is Resolved, the rest are New.
  const matching = ids.map((id, index) => ({
    id,
    status: index % 5 === 0 ? "resolved" : "new",
  }));

  it("selects only the comments with one of the statuses", () => {
    const next = selectCommentsByStatus(listState(["comment_2"]), matching, [
      "resolved",
    ]);
    expect([...next.selectedIds]).toEqual([
      "comment_1",
      "comment_6",
      "comment_11",
      "comment_16",
      "comment_21",
    ]);
  });

  it("opens the list for the comments behind Show all", () => {
    const next = selectCommentsByStatus(listState([]), matching, [
      "new",
      "resolved",
    ]);
    expect(next.selectedIds.size).toBe(25);
    expect(next.isExpanded).toBe(true);
    expect(getShownComments(ids, next.isExpanded)).toHaveLength(25);
  });

  it("leaves a list that is on screen whole as it is", () => {
    const few = matching.slice(0, 20);
    expect(selectCommentsByStatus(listState([]), few, ["new"]).isExpanded).toBe(
      false,
    );
    expect(
      selectCommentsByStatus(listState([], true), few, ["new"]).isExpanded,
    ).toBe(true);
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

import { describe, expect, it } from "vitest";
import {
  BulkStatusEnum,
  getBulkStatusNotice,
  getNothingToChangeMessage,
  getUnchangedNote,
  planBulkStatusChange,
} from "./bulk-status-change";

describe("BulkStatusEnum", () => {
  it("offers the five statuses a comment can be moved to", () => {
    expect(BulkStatusEnum.options).toEqual([
      "approved",
      "partially_approved",
      "rejected",
      "in_progress",
      "resolved",
    ]);
  });
});

describe("planBulkStatusChange", () => {
  it("sends only the comments that do not have the status yet", () => {
    expect(
      planBulkStatusChange(
        [
          { id: "a", status: "new" },
          { id: "b", status: "approved" },
          { id: "c", status: "resolved" },
        ],
        "approved",
      ),
    ).toEqual({
      status: "approved",
      feedbackIds: ["a", "c"],
      unchangedCount: 1,
    });
  });

  it("sends nothing when every comment has the status already", () => {
    const change = planBulkStatusChange(
      [
        { id: "a", status: "in_progress" },
        { id: "b", status: "in_progress" },
      ],
      "in_progress",
    );
    expect(change.feedbackIds).toEqual([]);
    expect(getNothingToChangeMessage(change)).toBe(
      "All 2 selected comments are already In progress.",
    );
  });

  it("names a single comment that has the status already", () => {
    const change = planBulkStatusChange(
      [{ id: "a", status: "rejected" }],
      "rejected",
    );
    expect(getNothingToChangeMessage(change)).toBe(
      "The selected comment is already Rejected.",
    );
  });
});

describe("getUnchangedNote", () => {
  it("says how many selected comments the count leaves out", () => {
    const change = { status: "approved" as const, feedbackIds: ["a"] };
    expect(getUnchangedNote({ ...change, unchangedCount: 1 })).toBe(
      "1 selected comment is already Approved and stays as it is.",
    );
    expect(getUnchangedNote({ ...change, unchangedCount: 4 })).toBe(
      "4 selected comments are already Approved and stay as they are.",
    );
  });

  it("says nothing when every selected comment changes", () => {
    expect(
      getUnchangedNote({
        status: "approved",
        feedbackIds: ["a"],
        unchangedCount: 0,
      }),
    ).toBeNull();
  });
});

describe("getBulkStatusNotice", () => {
  it("says how many comments changed and to what", () => {
    expect(
      getBulkStatusNotice({ status: "approved", changed: 3, requested: 3 }),
    ).toEqual({ tone: "success", message: "3 comments changed to Approved." });
    expect(
      getBulkStatusNotice({ status: "resolved", changed: 1, requested: 1 }),
    ).toEqual({ tone: "success", message: "1 comment changed to Resolved." });
  });

  it("warns when the server changed fewer than asked", () => {
    expect(
      getBulkStatusNotice({ status: "approved", changed: 2, requested: 3 }),
    ).toEqual({
      tone: "warning",
      message:
        "2 of 3 comments changed to Approved. The rest may have been deleted.",
    });
  });

  it("reports an error when nothing changed", () => {
    expect(
      getBulkStatusNotice({ status: "approved", changed: 0, requested: 2 }),
    ).toEqual({
      tone: "error",
      message: "No comments changed to Approved. They may have been deleted.",
    });
  });
});

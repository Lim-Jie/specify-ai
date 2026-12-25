import { describe, expect, it } from "vitest";
import { VisibleFeedbackStatusEnum } from "@/app/_domains/feedback";
import {
  BOARD_COLUMNS,
  getBoardColumnId,
  getBoardColumnStatuses,
  getDropStatus,
} from "./board-columns";

describe("BOARD_COLUMNS", () => {
  it("holds every visible Status once, in the order of the columns", () => {
    expect(
      BOARD_COLUMNS.flatMap(({ id }) => getBoardColumnStatuses(id)),
    ).toEqual(VisibleFeedbackStatusEnum.options);
  });

  it("keeps the three decisions in one column", () => {
    expect(getBoardColumnStatuses("decision")).toEqual([
      "approved",
      "partially_approved",
      "rejected",
    ]);
  });
});

describe("getBoardColumnId", () => {
  it.each(VisibleFeedbackStatusEnum.options)(
    "finds a column for a Feedback %s",
    (status) => {
      expect(BOARD_COLUMNS.map(({ id }) => id)).toContain(
        getBoardColumnId(status),
      );
    },
  );

  it("finds none for an Archived Feedback or an unknown Status", () => {
    expect(getBoardColumnId("closed")).toBeNull();
    expect(getBoardColumnId("a status added later")).toBeNull();
  });
});

describe("getDropStatus", () => {
  it("gives the card the Status of a column that has one", () => {
    expect(getDropStatus("new", "in_progress")).toBe("in_progress");
    expect(getDropStatus("rejected", "new")).toBe("new");
  });

  it("asks which decision when a card comes from another column", () => {
    expect(getDropStatus("new", "decision")).toBeNull();
    expect(getDropStatus("resolved", "decision")).toBeNull();
  });

  it("keeps the decision of a card reordered inside Decision", () => {
    expect(getDropStatus("partially_approved", "decision")).toBe(
      "partially_approved",
    );
  });
});

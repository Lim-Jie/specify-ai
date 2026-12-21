import { describe, expect, it } from "vitest";
import { listBoardReviewers } from "./board-reviewers";

const marie = { id: "1", name: "Marie", colorSlot: 0 };
const adam = { id: "2", name: "Adam", colorSlot: 1 };
const zoe = { id: "3", name: "Zoe", colorSlot: 2 };

describe("listBoardReviewers", () => {
  it("lists each person once, by name", () => {
    expect(
      listBoardReviewers([
        { status: "new", reviewer: marie },
        { status: "resolved", reviewer: adam },
        { status: "new", reviewer: marie },
      ]),
    ).toEqual([adam, marie]);
  });

  it("leaves out who only has archived feedback", () => {
    expect(
      listBoardReviewers([
        { status: "closed", reviewer: zoe },
        { status: "new", reviewer: adam },
      ]),
    ).toEqual([adam]);
  });
});

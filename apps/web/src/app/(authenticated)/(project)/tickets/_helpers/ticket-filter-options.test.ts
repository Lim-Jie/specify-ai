import { describe, expect, it } from "vitest";
import {
  listChosenLabels,
  type TicketFilterOption,
  toggleFilterOption,
} from "./ticket-filter-options";

const newOption = { label: "New", values: ["new"] };
const acceptance = {
  label: "Acceptance",
  values: ["approved", "partially_approved", "rejected"],
};
const approved = { label: "Approved", values: ["approved"] };
const options: TicketFilterOption<string>[] = [
  newOption,
  acceptance,
  approved,
  { label: "Partially approved", values: ["partially_approved"] },
  { label: "Rejected", values: ["rejected"] },
  { label: "Archived", values: ["closed"] },
];

describe("toggleFilterOption", () => {
  it("adds and removes one value", () => {
    expect(toggleFilterOption(["closed"], newOption)).toEqual([
      "closed",
      "new",
    ]);
    expect(toggleFilterOption(["closed", "new"], newOption)).toEqual([
      "closed",
    ]);
  });

  it("completes a group that is chosen in part", () => {
    expect(toggleFilterOption(["new", "rejected"], acceptance)).toEqual([
      "new",
      ...acceptance.values,
    ]);
  });

  it("clears a group that is chosen whole, and nothing else", () => {
    expect(
      toggleFilterOption(["new", ...acceptance.values], acceptance),
    ).toEqual(["new"]);
  });

  it("takes one value out of a whole group", () => {
    expect(toggleFilterOption(acceptance.values, approved)).toEqual([
      "partially_approved",
      "rejected",
    ]);
  });
});

describe("listChosenLabels", () => {
  it("names nothing without a filter", () => {
    expect(listChosenLabels(options, [])).toEqual([]);
  });

  it("names a whole group once", () => {
    expect(listChosenLabels(options, ["new", ...acceptance.values])).toEqual([
      "New",
      "Acceptance",
    ]);
  });

  it("names the values of a group that is chosen in part", () => {
    expect(
      listChosenLabels(options, ["rejected", "approved", "closed"]),
    ).toEqual(["Approved", "Rejected", "Archived"]);
  });

  it("still counts a value that no option has", () => {
    expect(listChosenLabels(options, ["gone", "new"])).toEqual([
      "New",
      "Unknown",
    ]);
  });
});

import { describe, expect, it } from "vitest";
import { sliceByStatus } from "./slice-by-status";

const counts = [
  { status: "closed", count: 2 },
  { status: "in_progress", count: 3 },
  { status: "new", count: 4 },
];

describe("sliceByStatus", () => {
  it("goes from New to Archived, across the end of a status", () => {
    expect(sliceByStatus({ counts, order: "asc", skip: 0, take: 5 })).toEqual([
      { status: "new", skip: 0, take: 4 },
      { status: "in_progress", skip: 0, take: 1 },
    ]);
  });

  it("starts the next page where the last one ended", () => {
    expect(sliceByStatus({ counts, order: "asc", skip: 5, take: 5 })).toEqual([
      { status: "in_progress", skip: 1, take: 2 },
      { status: "closed", skip: 0, take: 2 },
    ]);
  });

  it("reverses the statuses", () => {
    expect(sliceByStatus({ counts, order: "desc", skip: 0, take: 3 })).toEqual([
      { status: "closed", skip: 0, take: 2 },
      { status: "in_progress", skip: 0, take: 1 },
    ]);
  });

  it("takes nothing from an empty list", () => {
    expect(
      sliceByStatus({ counts: [], order: "asc", skip: 0, take: 5 }),
    ).toEqual([]);
  });
});

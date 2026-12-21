import { describe, expect, it } from "vitest";
import { sortByLastActive } from "./sort-by-last-active";

describe("sortByLastActive", () => {
  it("puts the latest first and those who never were active last, by name", () => {
    const people = [
      { name: "Mei", lastActiveAt: null },
      { name: "Farid", lastActiveAt: new Date("2026-12-19T00:00:00Z") },
      { name: "Aisyah", lastActiveAt: null },
      { name: "Priya", lastActiveAt: new Date("2026-12-21T00:00:00Z") },
    ];

    expect(sortByLastActive(people).map(({ name }) => name)).toEqual([
      "Priya",
      "Farid",
      "Aisyah",
      "Mei",
    ]);
  });
});

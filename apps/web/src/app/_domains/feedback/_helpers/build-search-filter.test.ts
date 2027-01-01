import { describe, expect, it } from "vitest";
import { buildSearchFilter } from "./build-search-filter";

const contains = (text: string) => ({ contains: text, mode: "insensitive" });

describe("buildSearchFilter", () => {
  it("finds everything when nothing is searched for", () => {
    expect(buildSearchFilter("  ", "ACM")).toEqual({});
  });

  it("finds a narrated Recording by the sentence it shows as its title", () => {
    expect(buildSearchFilter(" checkout ", "ACM")).toEqual({
      OR: [
        { comment: contains("checkout") },
        { comment: "", transcript: { firstSentence: contains("checkout") } },
      ],
    });
  });

  it("finds a ticket of this Project by its ID", () => {
    for (const search of ["acm-12", "#12", "12"]) {
      expect(buildSearchFilter(search, "ACM").OR).toContainEqual({
        ticketNumber: 12,
      });
    }
    expect(buildSearchFilter("XYZ-12", "ACM").OR).not.toContainEqual({
      ticketNumber: 12,
    });
  });

  it("searches for a percent sign, an underscore and a backslash as they are", () => {
    expect(buildSearchFilter("50%_\\", "ACM").OR).toContainEqual({
      comment: contains("50\\%\\_\\\\"),
    });
  });
});

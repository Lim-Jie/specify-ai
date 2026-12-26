import { describe, expect, it } from "vitest";
import {
  feedbackReferenceWhere,
  formatTicketId,
  readTicketId,
  readTicketQuery,
} from "./ticket-id";

describe("formatTicketId", () => {
  it("joins the prefix and the number", () => {
    expect(formatTicketId("ACM", 12)).toBe("ACM-12");
    expect(
      readTicketId({ ticketNumber: 3, project: { ticketPrefix: "SPC" } }),
    ).toBe("SPC-3");
  });
});

describe("readTicketQuery", () => {
  it.each([
    ["ACM-12", "ACM", 12],
    ["acm-12", "ACM", 12],
    [" #7 ", null, 7],
    ["42", null, 42],
  ])("reads %s as prefix %s and number %i", (query, prefix, number) => {
    expect(readTicketQuery(query)).toEqual({
      ticketPrefix: prefix,
      ticketNumber: number,
    });
  });

  it.each(["button", "ACM-", "12a", "", "ACM-1234567890"])(
    "names no number in %j",
    (query) => {
      expect(readTicketQuery(query)).toBeNull();
    },
  );
});

describe("feedbackReferenceWhere", () => {
  it("names a Feedback by its ticket ID, any case", () => {
    expect(feedbackReferenceWhere("acm-12")).toEqual({
      ticketNumber: 12,
      project: { ticketPrefix: "ACM" },
    });
  });

  it("names it by its id otherwise", () => {
    const id = "0b7a1c0e-7a0e-4d43-9c2f-6c1d2f0b3a11";
    expect(feedbackReferenceWhere(id)).toEqual({ id });
  });
});

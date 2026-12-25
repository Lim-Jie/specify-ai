import { describe, expect, it } from "vitest";
import {
  formatTicketId,
  readTicketId,
  readTicketNumberQuery,
} from "./ticket-id";

describe("formatTicketId", () => {
  it("joins the prefix and the number", () => {
    expect(formatTicketId("ACM", 12)).toBe("ACM-12");
    expect(
      readTicketId({ ticketNumber: 3, project: { ticketPrefix: "SPC" } }),
    ).toBe("SPC-3");
  });
});

describe("readTicketNumberQuery", () => {
  it.each([
    ["ACM-12", 12],
    ["acm-12", 12],
    [" #7 ", 7],
    ["42", 42],
  ])("reads %s as %i", (query, number) => {
    expect(readTicketNumberQuery(query)).toBe(number);
  });

  it.each(["button", "ACM-", "12a", "", "ACM-1234567890"])(
    "names no number in %j",
    (query) => {
      expect(readTicketNumberQuery(query)).toBeNull();
    },
  );
});

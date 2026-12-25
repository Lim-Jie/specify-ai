import { describe, expect, it } from "vitest";
import { listTicketPrefixCandidates } from "./list-ticket-prefix-candidates";

describe("listTicketPrefixCandidates", () => {
  it("starts with the derived prefix, then adds letters", () => {
    const candidates = listTicketPrefixCandidates("Acme Web");

    expect(candidates.slice(0, 3)).toEqual(["ACM", "ACMA", "ACMB"]);
    expect(candidates[26]).toBe("ACMZ");
    expect(candidates[27]).toBe("ACMAA");
    expect(candidates.at(-1)).toBe("ACMZZ");
  });

  it("never repeats a candidate", () => {
    const candidates = listTicketPrefixCandidates("Acme");

    expect(new Set(candidates).size).toBe(candidates.length);
  });

  it("keeps every candidate to letters, as a ticket ID requires", () => {
    for (const candidate of listTicketPrefixCandidates("42 Studio")) {
      expect(candidate).toMatch(/^[A-Z]+$/);
    }
  });
});

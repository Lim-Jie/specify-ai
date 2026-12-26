import { describe, expect, it } from "vitest";
import { deriveTicketPrefix } from "./derive-ticket-prefix";

describe("deriveTicketPrefix", () => {
  it("takes the first three letters, upper case", () => {
    expect(deriveTicketPrefix("Acme Website")).toBe("ACM");
  });

  it("skips digits, spaces and punctuation", () => {
    expect(deriveTicketPrefix("1-2 go, team")).toBe("GOT");
  });

  it("falls back when the name has fewer than three ASCII letters", () => {
    expect(deriveTicketPrefix("日本")).toBe("SPC");
    expect(deriveTicketPrefix("A")).toBe("SPC");
    // Two letters would let `OX` plus a letter clash with a derived `OXA`.
    expect(deriveTicketPrefix("Ox")).toBe("SPC");
  });

  it("always derives three letters", () => {
    for (const name of ["Ox", "Oxa", "Acme Website", "日本", "1-2 go"]) {
      expect(deriveTicketPrefix(name)).toHaveLength(3);
    }
  });
});

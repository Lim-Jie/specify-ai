import { describe, expect, it } from "vitest";
import { deriveTicketPrefix } from "./derive-ticket-prefix";

describe("deriveTicketPrefix", () => {
  it("takes the first three letters, upper case", () => {
    expect(deriveTicketPrefix("Acme Website")).toBe("ACM");
  });

  it("skips digits, spaces and punctuation", () => {
    expect(deriveTicketPrefix("1-2 go, team")).toBe("GOT");
  });

  it("keeps a two-letter name whole", () => {
    expect(deriveTicketPrefix("Ox")).toBe("OX");
  });

  it("falls back when the name has fewer than two ASCII letters", () => {
    expect(deriveTicketPrefix("日本")).toBe("SPC");
    expect(deriveTicketPrefix("A")).toBe("SPC");
  });
});

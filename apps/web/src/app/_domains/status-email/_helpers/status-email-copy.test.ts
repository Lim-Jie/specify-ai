import { describe, expect, it } from "vitest";
import { buildStatusEmailSubject, toSingleLine } from "./status-email-copy";

describe("status email copy", () => {
  it("strips line breaks and control characters from the subject", () => {
    expect(
      buildStatusEmailSubject("Acme\r\nBcc: victim@example.test\u0000"),
    ).toBe("Update on your feedback for Acme Bcc: victim@example.test");
  });

  it("caps user text", () => {
    expect(toSingleLine("a".repeat(300), 10)).toBe(`${"a".repeat(9)}…`);
    expect(buildStatusEmailSubject("b".repeat(300)).length).toBeLessThanOrEqual(
      120,
    );
  });

  it("drops the name when there is none", () => {
    expect(buildStatusEmailSubject(" \n ")).toBe("Update on your feedback");
  });
});

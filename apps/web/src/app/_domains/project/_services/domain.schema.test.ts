import { describe, expect, it } from "vitest";
import { DomainSchema } from "./domain.schema";

describe("DomainSchema", () => {
  it.each([
    ["localhost", "localhost"],
    ["http://localhost:3101/", "localhost"],
    ["https://www.example.com/shop", "example.com"],
  ])("reduces %s to %s", (value, expected) => {
    expect(DomainSchema.parse(value)).toBe(expected);
  });

  it.each(["", "intranet", "localhost.", "localhost/admin"])(
    "refuses %j",
    (value) => {
      expect(DomainSchema.safeParse(value).success).toBe(false);
    },
  );
});

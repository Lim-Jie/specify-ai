import { describe, expect, it } from "vitest";
import { SiteUrlSchema } from "./site-url.schema";

describe("SiteUrlSchema", () => {
  it.each([
    ["localhost", "http://localhost"],
    ["http://localhost:3101/", "http://localhost:3101"],
    ["https://www.example.com/shop", "https://www.example.com"],
    ["example.com", "https://example.com"],
  ])("keeps %s as %s", (value, expected) => {
    expect(SiteUrlSchema.parse(value)).toBe(expected);
  });

  it.each(["", "intranet", "localhost.", "ftp://example.com"])(
    "refuses %j",
    (value) => {
      expect(SiteUrlSchema.safeParse(value).success).toBe(false);
    },
  );
});

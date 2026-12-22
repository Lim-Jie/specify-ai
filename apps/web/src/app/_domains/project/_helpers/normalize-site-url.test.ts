import { describe, expect, it } from "vitest";
import { normalizeSiteUrl } from "./normalize-site-url";

describe("normalizeSiteUrl", () => {
  it.each([
    ["https://www.acme.com/shop", "https://www.acme.com"],
    ["http://staging.acme.com:8080/", "http://staging.acme.com:8080"],
    ["acme.com", "https://acme.com"],
    ["ACME.com", "https://acme.com"],
    ["https://acme.com:443", "https://acme.com"],
    ["localhost", "http://localhost"],
    ["localhost:3101", "http://localhost:3101"],
    ["http://localhost:3101/", "http://localhost:3101"],
    ["https://localhost:3000", "https://localhost:3000"],
  ])("keeps %s as %s", (value, expected) => {
    expect(normalizeSiteUrl(value)).toBe(expected);
  });

  it.each([
    "",
    "intranet",
    "localhost.",
    "ftp://acme.com",
    "https://user:secret@acme.com",
    "http://127.0.0.1:3000",
    "https://acme",
  ])("refuses %j", (value) => {
    expect(normalizeSiteUrl(value)).toBeNull();
  });
});

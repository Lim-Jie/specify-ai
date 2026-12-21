import { describe, expect, it } from "vitest";
import { isTimeZone } from "./is-time-zone";

describe("isTimeZone", () => {
  it("accepts the name of a time zone only", () => {
    expect(isTimeZone("Asia/Kuala_Lumpur")).toBe(true);
    expect(isTimeZone("UTC")).toBe(true);
    expect(isTimeZone("Mars/Olympus")).toBe(false);
    expect(isTimeZone("")).toBe(false);
  });
});

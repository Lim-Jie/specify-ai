import { describe, expect, it } from "vitest";
import { readClientIp } from "./read-client-ip";

describe("readClientIp", () => {
  it("prefers the proxy's own header", () => {
    expect(
      readClientIp(
        new Headers({
          "x-real-ip": "203.0.113.9",
          "x-forwarded-for": "1.1.1.1",
        }),
      ),
    ).toBe("203.0.113.9");
  });

  it("takes the entry the nearest proxy appended, not one the client wrote", () => {
    expect(
      readClientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" })),
    ).toBe("203.0.113.9");
  });

  it("answers null without either header", () => {
    expect(readClientIp(new Headers())).toBeNull();
  });
});

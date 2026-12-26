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

  it.each([
    ["no header", {}],
    ["a header that holds no IP", { "x-real-ip": "someone" }],
  ])("gives clients behind %s one name", (_case, headers) => {
    expect(readClientIp(new Headers(headers))).toBe("unknown");
  });

  it.each([
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"],
    ["2001:0DB8:0001:0002::9", "2001:db8:1:2::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["fe80::1%en0", "fe80:0:0:0::/64"],
    ["1::2:3:4:5:6:7", "1:0:2:3::/64"],
  ])("takes the network of %s, which is one client's", (ip, network) => {
    expect(readClientIp(new Headers({ "x-real-ip": ip }))).toBe(network);
  });

  it("keeps the IPv4 address inside an IPv6 one", () => {
    expect(
      readClientIp(new Headers({ "x-forwarded-for": "::ffff:203.0.113.9" })),
    ).toBe("::ffff:203.0.113.9");
  });
});

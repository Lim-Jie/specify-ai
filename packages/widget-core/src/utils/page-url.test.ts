import { describe, expect, it } from "vitest";

import { isSamePage } from "./page-url.js";

const PAGE = "https://shop.example/products?id=12";

describe("isSamePage", () => {
  it.each([
    ["an anchor", `${PAGE}#care`],
    ["tracking tags", `${PAGE}&utm_source=newsletter&UTM_Campaign=spring`],
    ["the parameter that asks for a PIN", `${PAGE}&specify`],
    [
      "another encoding of the same query",
      "https://shop.example/products?id=%31%32",
    ],
  ])("finds the page whatever %s it carries", (_name, href) => {
    expect(isSamePage(PAGE, href)).toBe(true);
  });

  it.each([
    ["another path", "https://shop.example/cart?id=12"],
    ["another query", "https://shop.example/products?id=13"],
    ["another origin", "https://other.example/products?id=12"],
    ["a route in the fragment", `${PAGE}#/reviews`],
  ])("tells a page apart by %s", (_name, href) => {
    expect(isSamePage(PAGE, href)).toBe(false);
  });

  it("tells apart the routes of a site that routes with the fragment", () => {
    expect(
      isSamePage("https://app.example/#/orders", "https://app.example/#/cart"),
    ).toBe(false);
    expect(
      isSamePage(
        "https://app.example/#!/orders",
        "https://app.example/#!/cart",
      ),
    ).toBe(false);
    expect(
      isSamePage(
        "https://app.example/?utm_medium=email#/orders",
        "https://app.example/#/orders",
      ),
    ).toBe(true);
  });

  it("matches an address that is not a URL with itself only", () => {
    expect(isSamePage("not a url", "not a url")).toBe(true);
    expect(isSamePage("not a url", PAGE)).toBe(false);
  });
});

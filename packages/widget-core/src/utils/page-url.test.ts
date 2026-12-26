import { describe, expect, it } from "vitest";

import { isSamePage, redactPageUrl } from "./page-url.js";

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

  it("finds the page of a saved address whose secrets were hidden", () => {
    const page = "https://app.example/invite?token=abc123&team=7";
    expect(isSamePage(redactPageUrl(page), page)).toBe(true);
    expect(
      isSamePage(redactPageUrl(page), "https://app.example/invite?team=7"),
    ).toBe(false);
  });

  it("finds the page of a saved address whose path had a secret", () => {
    const page = "https://app.example/invite/4f1a9c0be27d/accept";
    expect(isSamePage(redactPageUrl(page), page)).toBe(true);
    expect(isSamePage(redactPageUrl(page), "https://app.example/invite")).toBe(
      false,
    );
    expect(isSamePage(page, "https://app.example/invite/other-9c0be27d")).toBe(
      false,
    );
  });

  it("tells apart two pages a parameter named like a secret stands for", () => {
    const saved = redactPageUrl("https://shop.example/product?code=A1");
    expect(isSamePage(saved, "https://shop.example/product?code=B2")).toBe(
      false,
    );
    expect(isSamePage(saved, "https://shop.example/product?code=A1#care")).toBe(
      true,
    );
  });

  it("tells apart two pages by their secrets while it has both", () => {
    const invite = "https://app.example/invite?token=";
    expect(isSamePage(`${invite}abc`, `${invite}def`)).toBe(false);
    expect(isSamePage(redactPageUrl(`${invite}abc`), `${invite}def`)).toBe(
      true,
    );
  });

  it("matches an address that is not a URL with itself only", () => {
    expect(isSamePage("not a url", "not a url")).toBe(true);
    expect(isSamePage("not a url", PAGE)).toBe(false);
  });
});

describe("redactPageUrl", () => {
  it("hides the secret of a reset, invite or sign-in link", () => {
    expect(
      redactPageUrl(
        "https://app.example/reset?reset_token=abc&step=2&specify#/done?code=4f1a9c0be27d",
      ),
    ).toBe(
      "https://app.example/reset?reset_token=%5Bredacted%5D&step=2#/done?code=%5Bredacted%5D",
    );
  });

  it("hides the secret of an address that is not a whole URL", () => {
    expect(redactPageUrl("/reset?token=abc")).toBe(
      "/reset?token=%5Bredacted%5D",
    );
    expect(redactPageUrl("")).toBe("");
  });

  it("leaves an address without a secret as it is", () => {
    const href = "https://shop.example/search?q=a%20b&postcode=1010#reviews";
    expect(redactPageUrl(href)).toBe(href);
  });
});

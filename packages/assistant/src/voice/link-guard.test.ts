import { afterEach, describe, expect, it, vi } from "vitest";

import {
  checkLink,
  checkUrl,
  isButtonLink,
  startAddress,
} from "./link-guard.js";
import { pick, showPage } from "./test-page.js";

const PAGE = "https://shop.test/products?page=2";

function check(html: string) {
  showPage(html);
  return checkLink(pick("a, button"), PAGE);
}

afterEach(() => vi.restoreAllMocks());

describe("checkLink", () => {
  it.each([
    '<a href="/about">About</a>',
    '<a href="?page=3">Next</a>',
    '<a href="https://shop.test/faq" target="_self">FAQ</a>',
    '<a href="/blog/how-to-remove-stains">Article</a>',
    '<a href="/products#reviews">Reviews</a>',
  ])("follows %s", (html) => {
    expect(check(html)).toMatchObject({ allowed: true });
  });

  it.each([
    '<a href="https://other.test/">Other site</a>',
    '<a href="//other.test/">Other site</a>',
    '<a href="/about" target="_blank">New window</a>',
    '<a href="/list.pdf" download>File</a>',
    '<a href="javascript:void(0)">Script</a>',
    '<a href=" JavaScript:alert(1)">Script</a>',
    '<a href="mailto:a@b.co">Email</a>',
    '<a href="tel:123">Call</a>',
    '<a href="#">Nothing</a>',
    "<a>No address</a>",
    "<button>Button</button>",
    '<a href="/logout">Sign out</a>',
    '<a href="/account/sign-out">Sign out</a>',
    '<a href="/auth/sign_out">Sign out</a>',
    '<a href="/posts/3/delete">Delete</a>',
    '<a href="/unsubscribe?u=1">Unsubscribe</a>',
    '<a href="/cart?action=remove&id=1">Remove</a>',
    '<a href="/%6Cogout">Sign out</a>',
    '<a href="/cart/change?line=1">Change</a>',
    '<a href="/posts/3" data-method="delete">Delete</a>',
  ])("refuses %s", (html) => {
    expect(check(html)).toMatchObject({ allowed: false });
  });
});

describe("isButtonLink", () => {
  it.each([
    ['<a href="#">Open</a>', true],
    ['<a href="javascript:void(0)">Open</a>', true],
    ['<a href="#reviews">Reviews</a>', false],
    ['<a href="/logout">Sign out</a>', false],
    ['<a href="">Again</a>', false],
  ])("knows %s", (html, isButton) => {
    showPage(html);
    expect(isButtonLink(pick("a"))).toBe(isButton);
  });
});

describe("checkUrl", () => {
  it("resolves a path against the page", () => {
    expect(checkUrl("/about", PAGE)).toMatchObject({
      allowed: true,
      url: new URL("https://shop.test/about"),
    });
  });

  it("refuses another port of the same host", () => {
    expect(checkUrl("https://shop.test:8443/", PAGE).allowed).toBe(false);
  });
});

describe("startAddress", () => {
  it("does not repeat what the address did", () => {
    expect(startAddress("https://shop.test/p/1?add-to-cart=12")).toBe(
      "https://shop.test/p/1",
    );
    expect(startAddress("https://shop.test/unsubscribe/42")).toBe(
      "https://shop.test/",
    );
    expect(startAddress(PAGE)).toBe(PAGE);
  });
});

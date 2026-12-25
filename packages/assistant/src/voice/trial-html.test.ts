// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { buildTrialElements } from "./trial-html.js";

function build(html: string) {
  return buildTrialElements(html, document).map(
    (element) => (element as Element).outerHTML,
  );
}

describe("buildTrialElements", () => {
  it("keeps plain pieces, classes and icons", () => {
    expect(
      build(
        '<a class="nav" href="/cart"><svg viewBox="0 0 24 24"><path d="M1 1h2"/></svg>Cart</a>',
      ),
    ).toEqual([
      '<a class="nav" href="#"><svg viewBox="0 0 24 24"><path d="M1 1h2"></path></svg>Cart</a>',
    ]);
  });

  it.each([
    ["<p>Hi<script>alert(1)</script></p>", ["<p>Hi</p>"]],
    ['<p>Hi<img src="x" onerror="alert(1)"></p>', ["<p>Hi</p>"]],
    ['<p>Hi</p><iframe src="https://x.test"></iframe>', ["<p>Hi</p>"]],
    ["<style>*{color:red}</style><p>Hi</p>", ["<p>Hi</p>"]],
    [
      '<p class="card bg-[url(//x.test)] w-[calc(100%-1rem)]">Hi</p>',
      ['<p class="card w-[calc(100%-1rem)]">Hi</p>'],
    ],
    [
      "<p class=\"bg-[image-set('//x.test'_1x)] card\">Hi</p>",
      ['<p class="card">Hi</p>'],
    ],
    ['<p onclick="alert(1)" id="root">Hi</p>', ["<p>Hi</p>"]],
    ['<a href="javascript:alert(1)">Go</a>', ['<a href="#">Go</a>']],
    ['<p style="background-image: url(//x.test)">Hi</p>', ["<p>Hi</p>"]],
    [
      '<svg><use href="//x.test#a"/><foreignObject><p>Hi</p></foreignObject></svg>',
      ["<svg></svg>"],
    ],
    [
      '<svg><path fill="url(//x.test#a)" d="M0 0"/></svg>',
      ['<svg><path d="M0 0"></path></svg>'],
    ],
    ['<svg onload="alert(1)"><script>alert(1)</script></svg>', ["<svg></svg>"]],
  ])("lets nothing run or load: %s", (html, expected) => {
    expect(build(html)).toEqual(expected);
  });

  it("keeps a class or label that holds words such as image or url", () => {
    const card =
      '<div class="hero-image curly"><button aria-label="Upload image" title="Hourly rates" type="button">+</button></div>';
    expect(build(card)).toEqual([card]);
  });

  it("says what it can't use when nothing is left", () => {
    for (const tag of ["img", "script", "style", "iframe"]) {
      expect(() => build(`<${tag}></${tag}>`)).toThrow(`${tag} can't be used`);
    }
    expect(() => build("Just words")).toThrow("no element");
    expect(() => build("<p></p>".repeat(201))).toThrow("at most 200");
  });

  it("keeps a section with the shorthands it is laid out with", () => {
    const section =
      '<section style="padding: 16px; position: absolute;"><ol style="display: flex;"><li>One</li></ol></section>';
    expect(build(section)).toEqual([section]);
  });

  it("keeps a look that has to win over the site's own", () => {
    const strong = '<p style="width: 20px !important;">Hi</p>';
    expect(build(strong)).toEqual([strong]);
  });

  it("keeps the styles that are allowed", () => {
    expect(
      build('<p style="color: red; position: fixed; font-size: 20px">Hi</p>'),
    ).toEqual(['<p style="color: red; font-size: 20px;">Hi</p>']);
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import { coreOf, readName, readText } from "./element-text.js";
import { pick, showPage } from "./test-page.js";

it.each([
  ['<li id="box"><a id="core">Help</a></li>', "the link in a list item"],
  ['<div id="box"><span><b id="core">New</b></span></div>', "nested boxes"],
  ['<p id="core">See <a>Help</a></p>', "text around it"],
  ['<a id="core"><span>Help</span></a>', "a link, whatever is inside"],
  ['<div id="core"><a>One</a><a>Two</a></div>', "two things inside"],
])("finds what matters in %s: %s", (markup) => {
  showPage(markup);
  const outer = document.querySelector("#box") ?? pick("#core");
  expect(coreOf(outer)).toBe(pick("#core"));
});

describe("on a page with a secret in its address", () => {
  const SECRET = "4f1a9c0be27d";

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("reads the text and the name of an element without it", () => {
    window.history.replaceState(null, "", `/invite?token=${SECRET}`);
    showPage(`
      <p id="text">Your code: ${SECRET}</p>
      <button id="name" aria-label="Copy ${SECRET}"></button>
      <img id="file" src="/codes/${SECRET}.png">`);
    expect(readText(pick("#text"))).toBe("Your code: [redacted]");
    expect(readName(pick("#name"))).toBe("Copy [redacted]");
  });
});

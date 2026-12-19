// @vitest-environment jsdom
import { expect, it } from "vitest";

import { coreOf } from "./element-text.js";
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

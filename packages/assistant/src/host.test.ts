import { describe, expect, it } from "vitest";

import { BASE_CSS } from "./host.js";

describe("BASE_CSS", () => {
  it("keeps the host in the layout on a page that hides empty elements", () => {
    // A page rule beats a normal `:host` rule, and the host has no children.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(BASE_CSS);
    const host = [...sheet.cssRules].find(
      (rule): rule is CSSStyleRule =>
        rule instanceof CSSStyleRule && rule.selectorText === ":host",
    );
    expect(host?.style.getPropertyValue("display")).toBe("contents");
    expect(host?.style.getPropertyPriority("display")).toBe("important");
  });
});

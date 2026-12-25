import { describe, expect, it } from "vitest";

import { accentRule, WIDGET_CSS } from "./styles.js";

describe("accentRule", () => {
  it("sets the accent custom property on the host", () => {
    expect(accentRule("#16a34a")).toBe(
      ":host { --specify-accent: #16a34a; --specify-on-accent: #ffffff; }",
    );
  });

  it.each(["red; } * { display: none", "red }", "{ red"])(
    "drops a value that would escape the declaration: %s",
    (color) => {
      expect(accentRule(color)).toBe("");
    },
  );
});

describe("WIDGET_CSS", () => {
  it("keeps the host in the layout on a page that hides empty elements", () => {
    // A page rule beats a normal `:host` rule, and the host has no children.
    const [, host = ""] = /:host \{([^}]*)\}/.exec(WIDGET_CSS) ?? [];
    expect(host).toContain("display: contents !important;");
  });
});

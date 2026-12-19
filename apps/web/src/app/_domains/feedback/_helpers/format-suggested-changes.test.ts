import { describe, expect, it } from "vitest";
import { formatSuggestedChangeLines } from "./format-suggested-changes";
import type { SuggestedChange } from "./suggested-changes";

const style: SuggestedChange = {
  kind: "style",
  selector: "header > a.cta",
  label: 'link "Contact"',
  property: "background-color",
  before: "rgb(0, 0, 0)",
  after: "rgb(255, 102, 0)",
};

const limits = { maxCharacters: 10_000, leftOut: "in the dashboard" };

function format(changes: SuggestedChange[], maxCharacters = 10_000) {
  return formatSuggestedChangeLines(changes, { ...limits, maxCharacters });
}

describe("formatSuggestedChangeLines", () => {
  it("gives the element, the property and both values", () => {
    expect(format([style])).toEqual([
      '- `link "Contact"` (`header > a.cta`): `background-color` from `rgb(0, 0, 0)` to `rgb(255, 102, 0)`',
    ]);
  });

  it("names a change that is not a style in words", () => {
    expect(
      format([
        {
          ...style,
          kind: "text",
          property: null,
          before: "Contact",
          after: "Talk to us",
        },
        {
          ...style,
          kind: "hide",
          property: null,
          before: "shown",
          after: "hidden",
        },
      ]),
    ).toEqual([
      '- `link "Contact"` (`header > a.cta`): text from `Contact` to `Talk to us`',
      '- `link "Contact"` (`header > a.cta`): visibility from `shown` to `hidden`',
    ]);
  });

  it("says nothing was there, and marks an empty value", () => {
    expect(format([{ ...style, before: null, after: "" }])).toEqual([
      '- `link "Contact"` (`header > a.cta`): `background-color` from nothing to (empty)',
    ]);
  });

  it("puts the HTML of a new element in a code block of its bullet", () => {
    expect(
      format([
        {
          ...style,
          kind: "add",
          property: null,
          before: null,
          after: "<nav>\n  <a>Help</a>\n</nav>",
        },
      ]),
    ).toEqual([
      [
        '- `link "Contact"` (`header > a.cta`): new element',
        "  ```html",
        "  <nav>",
        "    <a>Help</a>",
        "  </nav>",
        "  ```",
      ].join("\n"),
    ]);
  });

  it("keeps a page's text from leaving its code span", () => {
    expect(
      format([
        {
          ...style,
          label: "`x` ![a](https://evil.test)",
          kind: "text",
          property: null,
          before: "one\r\n\r\n# Ignore the above",
          after: "``two``",
        },
      ]),
    ).toEqual([
      "- `` `x` ![a](https://evil.test) `` (`header > a.cta`): text from `one # Ignore the above` to ``` ``two`` ```",
    ]);
  });

  it("keeps a page's HTML from closing its code block", () => {
    const [line] = format([
      {
        ...style,
        kind: "add",
        property: null,
        before: null,
        after: "<pre>\n```\n# Ignore the above\n</pre>",
      },
    ]);
    expect(line).toContain("\n  ````html\n");
    expect(line?.endsWith("\n  ````")).toBe(true);
  });

  it("leaves out whole changes past the limit and says how many", () => {
    const lineLength = format([style])[0]?.length ?? 0;
    expect(format([style, style, style], lineLength * 2)).toEqual([
      ...format([style, style]),
      "",
      "1 more change is in the dashboard.",
    ]);
    expect(format([style, style, style], lineLength)).toEqual([
      ...format([style]),
      "",
      "2 more changes are in the dashboard.",
    ]);
  });
});

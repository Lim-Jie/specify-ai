import { describe, expect, it } from "vitest";
import { readHtmlText } from "./read-html-text";

describe("readHtmlText", () => {
  it("keeps the words and drops the tags", () => {
    expect(
      readHtmlText(
        '<ol style="margin: 0px"><li>Ordered</li>\n<li>Shipped</li></ol>',
      ),
    ).toBe("Ordered Shipped");
  });

  it("reads escaped characters once", () => {
    expect(readHtmlText("<p>Mugs &amp;&nbsp;bowls &amp;lt; RM 50</p>")).toBe(
      "Mugs & bowls &lt; RM 50",
    );
  });

  it("is not fooled by a bracket in a value", () => {
    expect(readHtmlText('<p title="a > b">Text</p>')).toBe("Text");
  });

  it("drops styles, scripts and a tag that was cut off", () => {
    expect(
      readHtmlText(
        '<style>p { color: red }</style><p>Text</p><div class="hero',
      ),
    ).toBe("Text");
  });

  it("is empty for a drawing without words", () => {
    expect(readHtmlText('<svg><circle r="4"></circle></svg>')).toBe("");
  });
});

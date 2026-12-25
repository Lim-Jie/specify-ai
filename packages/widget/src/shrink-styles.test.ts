import { describe, expect, it } from "vitest";

import { shrinkStyles } from "./shrink-styles.js";

describe("shrinkStyles", () => {
  it("leaves out indentation and comments", () => {
    const code = [
      "export const BOX_CSS = `",
      "  .box {",
      "    /* The page's own font. */",
      "    margin: 0  auto;",
      "    ${ACCENT}",
      "  }",
      "`;",
    ].join("\n");

    expect(shrinkStyles(code)).toBe(
      "export const BOX_CSS = ` .box { margin: 0 auto; ${ACCENT} } `;",
    );
  });

  it.each([
    `content: "a  /* b */  c";`,
    `content: 'a  "  b';`,
    `background: url("data:image/svg+xml,<path  d='M0  0'/>");`,
    `background: url(data:image/png;base64,AA/*BB*/CC);`,
  ])("keeps a quoted value and an address as written: %s", (declaration) => {
    const code = `const BOX_CSS = \`.box { ${declaration} }\`;`;

    expect(shrinkStyles(code)).toBe(code);
  });

  it("leaves everything else alone", () => {
    const code = "const rule = `\n  .box  {}\n`;\n\n  // A  note.\n";

    expect(shrinkStyles(code)).toBe(code);
  });
});

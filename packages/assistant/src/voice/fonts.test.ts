import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { embedFonts } from "./fonts.js";

type LoadedFace = Pick<
  FontFace,
  "family" | "weight" | "style" | "unicodeRange" | "status"
>;

type Descriptors = Record<string, string>;

/** jsdom drops the descriptors of a font face that matter here. */
function setUp(rules: Descriptors[], loaded: LoadedFace[]) {
  const cssRules = rules.map((descriptors) => ({
    cssText: "@font-face { }",
    style: Object.assign(Object.keys(descriptors), {
      getPropertyValue: (name: string) => descriptors[name] ?? "",
    }),
  }));
  Object.defineProperties(document, {
    styleSheets: { configurable: true, value: [{ href: null, cssRules }] },
    adoptedStyleSheets: { configurable: true, value: [] },
    fonts: { configurable: true, value: new Set(loaded) },
  });
}

function face(weight: string, changes: Partial<LoadedFace> = {}): LoadedFace {
  return {
    family: "Jost",
    weight,
    style: "normal",
    unicodeRange: "U+0-FF",
    status: "loaded",
    ...changes,
  };
}

function rule(weight: string, file = "latin", range = "U+0-FF"): Descriptors {
  return {
    "font-family": '"Jost"',
    "font-style": "normal",
    "font-weight": weight,
    "font-display": "swap",
    src: `url("/${file}.woff") format("woff"), url("/${file}.woff2") format("woff2")`,
    "unicode-range": range,
  };
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      Promise.resolve(
        url.includes("missing")
          ? new Response(null, { status: 404 })
          : // jsdom only reads blobs of its own.
            Object.assign(new Response(), {
              blob: () => Promise.resolve(new Blob([url])),
            }),
      ),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("embedFonts", () => {
  it("keeps the file of every weight that shares one", async () => {
    setUp(
      [rule("300"), rule("400"), rule("500"), rule("600")],
      [face("300"), face("400"), face("500"), face("600")],
    );
    const faces = (await embedFonts(document)).split("\n");
    expect(faces).toHaveLength(4);
    for (const [index, weight] of ["300", "400", "500", "600"].entries()) {
      expect(faces[index]).toContain(`font-weight: ${weight};`);
      expect(faces[index]).toMatch(/src: url\("data:[^"]+"\); }$/);
    }
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/latin\.woff2$/),
      expect.anything(),
    );
  });

  it("leaves out what the page never loaded", async () => {
    setUp(
      [rule("400"), rule("400", "cyrillic", "U+400-45F")],
      [
        face("400"),
        face("400", { unicodeRange: "U+400-45F", status: "unloaded" }),
      ],
    );
    const css = await embedFonts(document);
    expect(css.match(/@font-face/g)).toHaveLength(1);
    expect(css).toContain("U+0-FF");
  });

  it("goes on without a font that cannot be read", async () => {
    vi.spyOn(console, "warn").mockReturnValue();
    setUp([rule("400"), rule("700", "missing")], [face("400"), face("700")]);
    const css = await embedFonts(document);
    expect(css).toContain("font-weight: 400;");
    expect(css).not.toContain("font-weight: 700;");
  });
});

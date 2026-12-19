// Done here and not by the screenshot library: its choice of one format per
// face leaves every second `@font-face` without its file, and it skips the
// style sheets of other origins, such as Google Fonts.

const FETCH_TIMEOUT = 5000;
const SOURCE =
  /url\(\s*(["']?)(.+?)\1\s*\)(?:\s*format\(\s*["']?([^"')]+)["']?\s*\))?/g;

type Face = { style: CSSStyleDeclaration; base: string };

function load(url: string) {
  return fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT) }).then(
    (response) => {
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      return response;
    },
  );
}

async function readRules(sheet: CSSStyleSheet): Promise<CSSRule[]> {
  try {
    return [...sheet.cssRules];
  } catch {
    // The rules of another origin's sheet are closed to scripts, its text is not.
    if (!sheet.href) return [];
    const copy = new CSSStyleSheet();
    copy.replaceSync(await (await load(sheet.href)).text());
    return [...copy.cssRules];
  }
}

async function facesOf(sheet: CSSStyleSheet, base: string): Promise<Face[]> {
  const rules = await readRules(sheet).catch(() => []);
  return collectFaces(rules, sheet.href ?? base);
}

async function collectFaces(rules: CSSRule[], base: string): Promise<Face[]> {
  const found = await Promise.all(
    rules.map(async (rule): Promise<Face[]> => {
      if ("styleSheet" in rule && rule.styleSheet) {
        return facesOf(rule.styleSheet as CSSStyleSheet, base);
      }
      // Not `instanceof`: the rules of a frame have their own classes.
      if (rule.cssText.startsWith("@font-face") && "style" in rule) {
        return [{ style: rule.style as CSSStyleDeclaration, base }];
      }
      return "cssRules" in rule && !("selectorText" in rule)
        ? collectFaces([...(rule.cssRules as CSSRuleList)], base)
        : [];
    }),
  );
  return found.flat();
}

function keyOf(family: string, weight: string, style: string, range: string) {
  const plainWeight = { "": "400", normal: "400", bold: "700" }[weight];
  return [
    family.replace(/["']/g, ""),
    plainWeight ?? weight,
    style || "normal",
    range.replace(/\s/g, "") || "U+0-10FFFF",
  ]
    .join("|")
    .toLowerCase();
}

/** Faces the page declares and never needed: other alphabets, other weights. */
function unusedFaces(page: Document) {
  const used = new Set<string>();
  const unused = new Set<string>();
  page.fonts.forEach((face) => {
    const key = keyOf(face.family, face.weight, face.style, face.unicodeRange);
    (face.status === "loaded" ? used : unused).add(key);
  });
  // A face declared twice is only loaded once.
  used.forEach((key) => unused.delete(key));
  return unused;
}

/** One file per face is enough, the smallest one when there is a choice. */
function chooseFile(source: string) {
  const files = [...source.matchAll(SOURCE)].map(([, , url, format]) => ({
    url: url ?? "",
    format: format ?? "",
  }));
  return (
    files.find(({ url, format }) => /woff2/.test(`${format} ${url}`)) ??
    files.find(({ format }) => !/opentype|svg/.test(format)) ??
    files[0]
  );
}

function toDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("The font could not be read."));
    reader.readAsDataURL(blob);
  });
}

/** The fonts the page shows, as a style sheet that holds their files. */
export async function embedFonts(page: Document): Promise<string> {
  const sheets = [...page.styleSheets, ...page.adoptedStyleSheets];
  const faces = await Promise.all(
    sheets.map((sheet) => facesOf(sheet, page.baseURI)),
  );
  const unused = unusedFaces(page);
  const files = new Map<string, Promise<string>>();
  const readFile = (url: string) => {
    const known = files.get(url);
    if (known) return known;
    const file = load(url)
      .then((response) => response.blob())
      .then(toDataUrl);
    files.set(url, file);
    return file;
  };

  const rules = await Promise.all(
    faces
      .flat()
      .map(async ({ style, base }) => {
        const read = (name: string) => style.getPropertyValue(name).trim();
        const key = keyOf(
          read("font-family"),
          read("font-weight"),
          read("font-style"),
          read("unicode-range"),
        );
        if (unused.has(key)) return "";
        const source = read("src");
        const file = chooseFile(source);
        // Without a file it names an installed font, which works as it is.
        const embedded = file
          ? `url("${await readFile(new URL(file.url, base).toString())}")`
          : source;
        const descriptors = Array.from(style)
          .filter((name) => name !== "src" && name !== "font-display")
          .map((name) => `${name}: ${read(name)};`);
        return `@font-face { ${descriptors.join(" ")} src: ${embedded}; }`;
      })
      .map((rule) =>
        rule.catch((error: unknown) => {
          console.warn("[specify] a font is missing in the screenshot:", error);
          return "";
        }),
      ),
  );
  return rules.filter(Boolean).join("\n");
}

import { describe, expect, it } from "vitest";
import { splitMessageText } from "./split-message-text";

function linksIn(text: string) {
  return splitMessageText(text).flatMap((part) =>
    part.kind === "link" ? [part.href] : [],
  );
}

describe("splitMessageText", () => {
  it("keeps the whole text, in order", () => {
    expect(
      splitMessageText(
        "Set `gap: 8px` as on https://client.test/shop, please.",
      ),
    ).toEqual([
      { kind: "text", text: "Set " },
      { kind: "code", text: "gap: 8px" },
      { kind: "text", text: " as on " },
      {
        kind: "link",
        text: "https://client.test/shop",
        href: "https://client.test/shop",
      },
      { kind: "text", text: ", please." },
    ]);
  });

  it("finds a block of code, without its fence and language", () => {
    expect(
      splitMessageText("Try:\n```css\n.a {\n  gap: 8px;\n}\n```\nIs it right?"),
    ).toEqual([
      { kind: "text", text: "Try:\n" },
      { kind: "codeBlock", text: ".a {\n  gap: 8px;\n}" },
      { kind: "text", text: "Is it right?" },
    ]);
  });

  it.each([
    ["Is it https://client.test/a?", "https://client.test/a"],
    ["(see https://client.test/a)", "https://client.test/a"],
    ["https://client.test/a_(b).", "https://client.test/a_(b)"],
    ["[shop](https://client.test/a)", "https://client.test/a"],
    ["**https://client.test/a**", "https://client.test/a"],
    ["https://client.test/a?b=1&c=[2]#d", "https://client.test/a?b=1&c=[2]#d"],
    ["请看https://client.test/a。", "https://client.test/a"],
    ["HTTP://CLIENT.TEST/a", "http://client.test/a"],
  ])("leaves the punctuation around an address out in %j", (text, href) => {
    expect(linksIn(text)).toEqual([href]);
  });

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(document.cookie)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "ftp://client.test/a",
    "//client.test/a",
    "www.client.test",
    "mailto:dana@client.test",
    "https://",
    "https://...",
    "https://client.test@evil.test/login",
    "https://client.test:pass@evil.test/login",
    "`https://client.test/a`",
    "```\nhttps://client.test/a\n```",
    "",
  ])("makes no link of %j", (text) => {
    expect(linksIn(text)).toEqual([]);
  });

  it("links only the web address behind another scheme", () => {
    expect(
      splitMessageText("javascript:alert(1)//https://client.test/a"),
    ).toEqual([
      { kind: "text", text: "javascript:alert(1)//" },
      {
        kind: "link",
        text: "https://client.test/a",
        href: "https://client.test/a",
      },
    ]);
  });

  it("ends an address at a character that is not seen", () => {
    expect(linksIn("https://client.test/\u202egpj.exe")).toEqual([
      "https://client.test/",
    ]);
  });

  it("leaves tags as the words they are", () => {
    const text = '<img src=x onerror="alert(1)"> <a href="/x">hi</a>';

    expect(splitMessageText(text)).toEqual([{ kind: "text", text }]);
    expect(linksIn('<a href="https://client.test/a">hi</a>')).toEqual([
      "https://client.test/a",
    ]);
  });

  it("leaves code that is never closed as it is", () => {
    const text = "```css\n.a { gap: 8px";

    expect(splitMessageText(text)).toEqual([{ kind: "text", text }]);
  });

  it.each([
    ["brackets", `https://client.test/${")".repeat(100_000)}`],
    ["backticks", "`".repeat(100_000)],
    ["open code", "`a\n".repeat(50_000)],
    ["open fences", "``` ".repeat(33_333)],
    ["addresses", "https://a.test. ".repeat(10_000)],
  ])("stays fast with thousands of %s", (_, text) => {
    const start = performance.now();
    splitMessageText(text);

    expect(performance.now() - start).toBeLessThan(1_000);
  });
});

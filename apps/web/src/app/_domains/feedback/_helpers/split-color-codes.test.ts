import { describe, expect, it } from "vitest";
import { splitColorCodes } from "./split-color-codes";

function colorsIn(text: string) {
  return splitColorCodes(text)
    .filter((part) => part.isColor)
    .map((part) => part.text);
}

describe("splitColorCodes", () => {
  it("keeps the whole text, in order", () => {
    expect(splitColorCodes("From #E8833A to rgb(47, 72, 84).")).toEqual([
      { text: "From ", isColor: false },
      { text: "#E8833A", isColor: true },
      { text: " to ", isColor: false },
      { text: "rgb(47, 72, 84)", isColor: true },
      { text: ".", isColor: false },
    ]);
  });

  it.each([
    ["#fff", ["#fff"]],
    ["#333, then #000", ["#333", "#000"]],
    ["#112233", ["#112233"]],
    ["#11223344", ["#11223344"]],
    ["hsl(20 60% 50% / 0.5)", ["hsl(20 60% 50% / 0.5)"]],
    ["(#AbC)", ["#AbC"]],
  ])("finds the codes in %s", (text, codes) => {
    expect(colorsIn(text)).toEqual(codes);
  });

  it.each([
    "issue #123",
    "order #1024",
    "/shop#add",
    "&#039;",
    "#content",
    "#added",
    "make it red",
    "rgb(url(x))",
    "",
  ])("finds none in %j", (text) => {
    expect(colorsIn(text)).toEqual([]);
  });
});

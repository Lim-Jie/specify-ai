import { describe, expect, it } from "vitest";
import { isCssColor } from "./is-css-color";

describe("isCssColor", () => {
  it.each([
    "#fff",
    "#ff66",
    "#FF6600",
    "#ff660080",
    "rgb(255, 102, 0)",
    "rgba(0, 0, 0, 0.5)",
    "rgb(255 102 0 / 50%)",
    "hsl(210deg 50% 40%)",
    "oklch(0.7 0.15 50)",
    "color(display-p3 1 0.4 0)",
    "rebeccapurple",
    " tomato ",
  ])("accepts %s", (value) => {
    expect(isCssColor(value)).toBe(true);
  });

  it.each([
    "",
    "none",
    "inherit",
    "currentColor",
    "16px",
    "#ff660",
    "bold 12px",
    "rgb(0, 0, 0) rgb(1, 1, 1)",
    "url(https://evil.test/a.png)",
    "red;background-image:url(https://evil.test/a.png)",
    "rgb(0,0,0);background:url(x)",
    "var(--brand)",
  ])("refuses %s", (value) => {
    expect(isCssColor(value)).toBe(false);
  });
});

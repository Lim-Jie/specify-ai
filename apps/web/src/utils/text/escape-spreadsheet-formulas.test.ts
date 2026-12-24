import { describe, expect, it } from "vitest";
import { escapeSpreadsheetFormulas } from "./escape-spreadsheet-formulas";

describe("escapeSpreadsheetFormulas", () => {
  it.each([
    '=HYPERLINK("https://evil.test","Open")',
    "+1+1",
    "-2+3",
    "@SUM(1)",
    "\t=1",
    "\r=1",
    "\n=1",
    "\uFF1D1+1",
  ])("puts a quote in front of %j", (value) => {
    expect(escapeSpreadsheetFormulas([{ firstName: value }])).toEqual([
      { firstName: `'${value}` },
    ]);
  });

  it("leaves other text, numbers, empty values and the column order alone", () => {
    const row = {
      email: "ana@client.test",
      firstName: "Ana",
      lastName: "",
      seats: -3,
      banned: null,
    };

    const [escaped] = escapeSpreadsheetFormulas([row]);

    expect(escaped).toEqual(row);
    expect(Object.keys(escaped ?? {})).toEqual(Object.keys(row));
  });
});

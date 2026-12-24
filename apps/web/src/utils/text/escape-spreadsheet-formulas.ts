// A spreadsheet runs a cell that starts with one of these as a formula: the
// ASCII four, their full-width forms, a tab and a line break (OWASP, CSV
// injection).
const FORMULA_START = /^[=+\-@\t\r\n\uFF1D\uFF0B\uFF0D\uFF20]/;

/**
 * The rows with a quote in front of every text cell a spreadsheet would run as
 * a formula, so a name such as `=HYPERLINK(...)` reads as text once exported.
 */
export function escapeSpreadsheetFormulas(
  rows: Array<Record<string, unknown>>,
) {
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([column, value]) => [
        column,
        typeof value === "string" && FORMULA_START.test(value)
          ? `'${value}`
          : value,
      ]),
    ),
  );
}

import { changeWords, isColour } from "@fasterfixes/core";
import type { SuggestedChange } from "@workspace/voice-protocol";

import { createElement } from "../dom.js";

/** The rest is on the board. */
const SHOWN = 5;

function createValue(value: string) {
  const swatch = createElement("i", { className: "swatch" });
  swatch.style.background = value;
  return createElement("span", { className: "change-value" }, [
    isColour(value) ? swatch : null,
    document.createTextNode(value),
  ]);
}

function createLine(change: SuggestedChange, heading: string | null) {
  const { name, before, after } = changeWords(change);
  return createElement("li", {}, [
    heading
      ? createElement("strong", { className: "change-of", text: heading })
      : null,
    createElement("span", { className: "change-name", text: name }),
    createElement("span", {}, [
      ...(before === null
        ? []
        : [createValue(before), document.createTextNode(" → ")]),
      createValue(after),
    ]),
  ]);
}

/** The element a run of changes is about, over the first of them. */
function headingOf(changes: readonly SuggestedChange[], index: number) {
  const change = changes[index];
  // Hidden and added ones say which element it is already.
  if (!change || change.kind === "hide" || change.kind === "add") return null;
  return change.label === changes[index - 1]?.label ? null : change.label;
}

/** The exact values of a suggestion, from what to what. */
export function createChangeList(changes: readonly SuggestedChange[]) {
  const isOneOfMany = new Set(changes.map(({ label }) => label)).size > 1;
  const rest = changes.length - SHOWN;
  return createElement(
    "ul",
    { className: "changes", attributes: { "aria-label": "Suggested changes" } },
    [
      ...changes
        .slice(0, SHOWN)
        .map((change, index) =>
          createLine(change, isOneOfMany ? headingOf(changes, index) : null),
        ),
      rest > 0
        ? createElement("li", {
            className: "change-rest",
            text: `${rest} more`,
          })
        : null,
    ],
  );
}

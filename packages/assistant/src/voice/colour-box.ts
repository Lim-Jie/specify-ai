import { createElement, createIconButton } from "../dom.js";
import { toHex } from "./colour.js";
import { hasOwnText, styleOf } from "./element-text.js";

type ColourBoxInput = {
  onPick: (element: Element, property: string, value: string) => void;
  /** The User let go of the picker. */
  onPicked: () => void;
  onUndo: () => void;
};

const HEX = /^#?([\da-f]{6}|[\da-f]{3})$/i;

function fullHex(value: string) {
  const digits = HEX.exec(value.trim())?.[1];
  if (!digits) return null;
  const six = digits.length === 3 ? digits.replace(/./g, "$&$&") : digits;
  return `#${six.toUpperCase()}`;
}

/** The colours of an element a person would want to change. */
function coloursOf(element: Element) {
  const style = styleOf(element);
  const isIcon = element.namespaceURI?.endsWith("svg") ?? false;
  const holdsText =
    hasOwnText(element) || element.matches("a, button, h1, h2, h3, h4, h5, h6");
  const border = Number.parseFloat(style.borderTopWidth) > 0;
  return [
    ...(isIcon ? [] : [{ name: "Background", property: "background-color" }]),
    ...(holdsText || isIcon
      ? [{ name: isIcon ? "Icon" : "Text", property: "color" }]
      : []),
    ...(border ? [{ name: "Border", property: "border-color" }] : []),
  ].map((colour) => ({
    ...colour,
    // Nothing solid to start from, such as no background at all.
    value: toHex(style.getPropertyValue(colour.property)),
  }));
}

/**
 * The colours of the element on show, to change them by hand. Costs no Claude:
 * it only paints the assistant's copy of the page.
 */
export function createColourBox({ onPick, onPicked, onUndo }: ColourBoxInput) {
  const rows = createElement("div", { className: "colour-rows" });
  const element = createElement(
    "div",
    {
      className: "colour-box",
      attributes: { role: "group", "aria-label": "Colors" },
    },
    [rows, createIconButton("undo", "Undo the last change", onUndo)],
  );
  element.hidden = true;
  let shown: Element | null = null;

  function createRow(
    subject: Element,
    { name, property, value }: ReturnType<typeof coloursOf>[number],
  ) {
    const swatch = createElement("input", {
      className: "colour-swatch",
      attributes: {
        type: "color",
        value: (value ?? "#FFFFFF").toLowerCase(),
        "aria-label": `${name} color`,
      },
    });
    const code = createElement("input", {
      className: "colour-code",
      attributes: {
        type: "text",
        value: value ?? "",
        placeholder: "None",
        spellcheck: "false",
        autocomplete: "off",
        maxlength: "7",
        "aria-label": `${name} color code`,
      },
    });
    swatch.addEventListener("input", () => {
      code.value = swatch.value.toUpperCase();
      onPick(subject, property, swatch.value);
    });
    swatch.addEventListener("change", onPicked);
    code.addEventListener("change", () => {
      const hex = fullHex(code.value);
      if (!hex) {
        code.value = swatch.value.toUpperCase();
        return;
      }
      code.value = hex;
      swatch.value = hex.toLowerCase();
      onPick(subject, property, hex);
      onPicked();
    });
    return createElement("div", { className: "colour-row" }, [
      createElement("span", { className: "colour-name", text: name }),
      swatch,
      code,
    ]);
  }

  return {
    element,
    /** Reads the colours again, which an undo or the Developer may have changed. */
    show(subject: Element | null) {
      shown = subject?.isConnected ? subject : null;
      element.hidden = !shown;
      rows.replaceChildren(
        ...(shown
          ? coloursOf(shown).map((colour) =>
              createRow(shown as Element, colour),
            )
          : []),
      );
    },
    get subject() {
      return shown;
    },
  };
}

import { DEFAULT_WIDGET_COLOR } from "@fasterfixes/core";

import { guardHost } from "./host-guard.js";

/** Also set by the Faster Fixes Widget: an element no capture ever includes. */
export const WIDGET_ATTRIBUTE = "data-ff-widget";

export type Host = {
  shadow: ShadowRoot;
  addStyles: (css: string) => void;
  remove: () => void;
};

function accentRule(color: string) {
  // The value lands in a stylesheet: a `;` or a brace would escape the declaration.
  return /[;{}]/.test(color)
    ? `:host { --accent: ${DEFAULT_WIDGET_COLOR}; }`
    : `:host { --accent: ${color}; }`;
}

/** Mounts an element whose shadow root holds everything the assistant shows. */
export function mountHost(color: string): Host {
  const host = document.createElement("div");
  host.setAttribute(WIDGET_ATTRIBUTE, "");
  host.setAttribute("data-specify", "");
  const shadow = host.attachShadow({ mode: "open" });

  function addStyles(css: string) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
  }
  addStyles(accentRule(color));

  // A site's keyboard shortcuts see the host, not the text box inside it, and
  // would fire while the User types.
  for (const type of ["keydown", "keyup", "keypress"]) {
    shadow.addEventListener(type, (event) => event.stopPropagation());
  }

  const unguard = guardHost(host);
  document.body.appendChild(host);

  return {
    shadow,
    addStyles,
    remove() {
      unguard();
      host.remove();
    },
  };
}

import { DEFAULT_WIDGET_COLOR } from "@fasterfixes/core";
import type { Theme } from "@fasterfixes/widget/internal";

import { guardHost } from "./host-guard.js";

/** Also set by the Faster Fixes Widget: an element no capture ever includes. */
export const WIDGET_ATTRIBUTE = "data-ff-widget";

export type Host = {
  shadow: ShadowRoot;
  addStyles: (css: string) => void;
  setTheme: (theme: Theme) => void;
  remove: () => void;
};

// One step under the Faster Fixes Widget, so its list and forms open over the
// panel rather than under it.
const BASE_CSS = `
  :host {
    all: initial;
    display: contents;
    --z: 2147483646;
    --assistant: #16a34a;
    --user: #2563eb;
    --surface: #ffffff;
    --text: #18181b;
    --body: #52525b;
    --muted: #71717a;
    --faint: #a1a1aa;
    --line: #e4e4e7;
    --line-strong: #a1a1aa;
    --fill: #f4f4f5;
    --confirm: #15803d;
    --danger: #b91c1c;
    --shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
    --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    --viewer-font: var(--font);
  }
  :host([data-theme="dark"]) {
    --user: #60a5fa;
    --surface: #18181b;
    --text: #f4f4f5;
    --body: #d4d4d8;
    --muted: #a1a1aa;
    --faint: #71717a;
    --line: #333338;
    --line-strong: #71717a;
    --fill: #27272a;
    --confirm: #4ade80;
    --danger: #f87171;
    --shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
    color-scheme: dark;
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }
  /* No ring on focus: each control changes its border or fill instead. Where
     the system forces its own colours, the transparent line is drawn. */
  :focus-visible { outline: 2px solid transparent; }
`;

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
  addStyles(BASE_CSS);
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
    setTheme(theme) {
      host.dataset.theme = theme;
    },
    remove() {
      unguard();
      host.remove();
    },
  };
}

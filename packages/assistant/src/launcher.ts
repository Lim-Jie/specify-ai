import type { WidgetPosition } from "@fasterfixes/core";

import { createButton, createElement, createIcon } from "./dom.js";
import type { Host } from "./host.js";
import { placeParts } from "./layout.js";

export type Launcher = {
  /** Holds the assistant's face while a conversation runs collapsed. */
  slot: HTMLElement;
  setBusy: (busy: boolean) => void;
  /** Whether the panel is open, for assistive technology. */
  setExpanded: (expanded: boolean) => void;
  /** Whether a conversation is running. */
  setLive: (live: boolean) => void;
  showError: (message: string) => void;
  focus: () => void;
};

// One step under the Faster Fixes Widget, so its list and forms open over the
// button rather than under it.
const launcherCss = (position: WidgetPosition) => `
  :host {
    all: initial;
    display: contents;
    --z: 2147483646;
    --assistant: #16a34a;
    --user: #2563eb;
    --text: #18181b;
    --muted: #71717a;
    --line: #e4e4e7;
    --line-strong: #a1a1aa;
    --fill: #f4f4f5;
    --shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
    --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }
  /* No ring on focus: each control changes its border or fill instead. Where
     the system forces its own colours, the transparent line is drawn. */
  :focus-visible { outline: 2px solid transparent; }

  .launcher {
    position: fixed;
    z-index: var(--z);
    ${placeParts(position).launcher}
  }
  .launcher-button {
    all: initial;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-width: 72px;
    height: 40px;
    padding: 0 14px;
    border: 1px solid transparent;
    background: var(--accent);
    color: #fff;
    font: 600 14px/1 var(--font);
    box-shadow: var(--shadow);
    cursor: pointer;
  }
  .launcher-button[data-live="true"] {
    border-color: var(--line);
    background: #fff;
    color: var(--text);
  }
  .launcher-button:focus-visible { text-decoration: underline; }
  .launcher-button[aria-busy="true"] { opacity: 0.7; cursor: progress; }
  .launcher-slot { display: flex; }
  .launcher-slot:empty { display: none; }
  .launcher-button[data-live="true"] svg { display: none; }
  .launcher-error {
    position: absolute;
    bottom: calc(100% + 8px);
    ${position.includes("right") ? "right" : "left"}: 0;
    width: max-content;
    max-width: 240px;
    margin: 0;
    padding: 8px 10px;
    border: 1px solid var(--line);
    background: #fff;
    color: var(--text);
    font: 13px/1.4 var(--font);
  }
`;

const ERROR_SHOWN_MS = 6000;

/** The AI button, beside the Faster Fixes one. */
export function createLauncher(
  host: Host,
  position: WidgetPosition,
  onPress: () => void,
): Launcher {
  host.addStyles(launcherCss(position));
  const slot = createElement("span", { className: "launcher-slot" });
  const button = createButton(
    {
      className: "launcher-button",
      attributes: {
        "aria-label": "Talk to the AI assistant",
        "aria-expanded": "false",
      },
    },
    onPress,
    [createIcon("voice", 16), slot, document.createTextNode("AI")],
  );
  const error = createElement("p", {
    className: "launcher-error",
    attributes: { role: "alert" },
  });
  error.hidden = true;
  host.shadow.appendChild(
    createElement("div", { className: "launcher" }, [button, error]),
  );
  let errorTimer: ReturnType<typeof setTimeout> | undefined;

  return {
    slot,
    setBusy(busy) {
      button.setAttribute("aria-busy", String(busy));
    },
    setExpanded(expanded) {
      button.setAttribute("aria-expanded", String(expanded));
    },
    setLive(live) {
      button.dataset.live = String(live);
    },
    showError(message) {
      clearTimeout(errorTimer);
      error.textContent = message;
      error.hidden = false;
      errorTimer = setTimeout(() => {
        error.hidden = true;
      }, ERROR_SHOWN_MS);
    },
    focus: () => button.focus(),
  };
}

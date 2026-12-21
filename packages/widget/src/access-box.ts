import type { AccessResult, Labels } from "@workspace/widget-core";

import { WIDGET_ATTRIBUTE } from "./capture-attributes.js";
import { guardHost } from "./host-guard.js";
import { createIcon } from "./icons.js";
import { accentRule, WIDGET_CSS } from "./styles.js";

const PIN_LENGTH = 4;

const ACCESS_BOX_CSS = `
  :host { --access-error: #b91c1c; }
  :host([data-theme="dark"]) { --access-error: #f87171; }

  .access {
    width: 320px;
    max-width: calc(100vw - 32px);
    padding: 24px;
    border: 1px solid var(--line);
    border-radius: var(--specify-radius);
    background-color: var(--specify-background);
    color: var(--specify-foreground);
    box-shadow: var(--shadow);
    font: 14px/1.4 var(--specify-font-family);
  }
  .access::backdrop { background-color: rgba(9, 9, 11, 0.4); }
  .access-close { position: absolute; top: 12px; right: 12px; }
  .access-title { margin: 0; font-size: 16px; font-weight: 600; }
  /* What to type, until there is something to say about what was typed. */
  .access-message { margin: 4px 0 20px; color: var(--muted); }
  .access[data-state="wrong"] .access-message,
  .access[data-state="closed"] .access-message { color: var(--access-error); }

  .access-cells {
    position: relative;
    display: grid;
    grid-template-columns: repeat(${PIN_LENGTH}, 1fr);
    gap: 8px;
  }
  /* The one real field, over the cells that draw it: pasting, a phone keyboard
     and a screen reader work as in any other. 16px keeps iOS from zooming. */
  .access-field {
    all: initial;
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    font-size: 16px;
    cursor: text;
  }
  .access-cell {
    display: grid;
    place-items: center;
    height: 56px;
    border: 1px solid var(--line-strong);
    border-radius: var(--specify-radius);
    font-size: 22px;
    font-weight: 600;
    line-height: 1;
  }
  .access-field:focus ~ .access-cell[data-active] {
    border-color: var(--specify-accent);
    box-shadow: inset 0 0 0 1px var(--specify-accent);
  }
  .access[data-state="wrong"] .access-cell { border-color: var(--access-error); }
  .access[data-state="busy"] .access-cells,
  .access[data-state="closed"] .access-cells { opacity: 0.55; }
`;

export type AccessBoxInput = {
  color: string;
  labels: Labels;
  /** Asks the dashboard about a PIN. */
  onPin: (pin: string) => Promise<AccessResult>;
  onOpened: (reviewerToken: string) => void;
  /** Closed by the Reviewer, and not by the code that opened it. */
  onDismiss: () => void;
};

function describeRefusal(
  result: Exclude<AccessResult, { outcome: "opened" }>,
  labels: Labels,
) {
  switch (result.outcome) {
    case "refused":
      return labels.accessRefused;
    case "paused":
      return labels.accessPaused(Math.ceil(result.retryAfterSeconds / 60));
    case "unavailable":
      return labels.accessUnavailable;
    case "failed":
      return labels.accessFailed;
  }
}

/** Opens the box where a Reviewer types their PIN. Returns what closes it. */
export function openAccessBox({
  color,
  labels,
  onPin,
  onOpened,
  onDismiss,
}: AccessBoxInput): () => void {
  const host = document.createElement("div");
  host.setAttribute(WIDGET_ATTRIBUTE, "");
  const shadow = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(WIDGET_CSS + ACCESS_BOX_CSS + accentRule(color));
  shadow.adoptedStyleSheets = [sheet];
  const unguardHost = guardHost(host, shadow);

  const dialog = document.createElement("dialog");
  dialog.className = "access";
  dialog.setAttribute("aria-labelledby", "access-title");
  dialog.setAttribute("aria-describedby", "access-message");

  const title = document.createElement("h2");
  title.id = "access-title";
  title.className = "access-title";
  title.textContent = labels.accessTitle;

  const message = document.createElement("p");
  message.id = "access-message";
  message.className = "access-message";
  message.setAttribute("aria-live", "assertive");
  message.textContent = labels.accessHint;

  const field = document.createElement("input");
  field.className = "access-field";
  field.setAttribute("aria-label", labels.accessField);
  field.autocomplete = "off";
  field.autocapitalize = "characters";
  field.spellcheck = false;

  const cells = Array.from({ length: PIN_LENGTH }, () => {
    const cell = document.createElement("span");
    cell.className = "access-cell";
    cell.setAttribute("aria-hidden", "true");
    return cell;
  });
  const row = document.createElement("div");
  row.className = "access-cells";
  row.append(field, ...cells);

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "icon-action access-close";
  closeButton.setAttribute("aria-label", labels.closeButton);
  closeButton.append(createIcon(document, "close", 18));

  // Last, so the field has the focus when the box opens.
  dialog.append(title, message, row, closeButton);
  shadow.append(dialog);

  let removed = false;
  function remove() {
    removed = true;
    unguardHost();
    host.remove();
  }

  function draw() {
    cells.forEach((cell, index) => {
      cell.textContent = field.value[index] ?? "";
      const active = Math.min(field.value.length, PIN_LENGTH - 1);
      cell.toggleAttribute("data-active", index === active);
    });
  }

  async function submit() {
    dialog.dataset.state = "busy";
    field.readOnly = true;
    const result = await onPin(field.value);
    if (removed) return;
    if (result.outcome === "opened") {
      remove();
      onOpened(result.reviewerToken);
      return;
    }
    const isOver =
      result.outcome === "paused" || result.outcome === "unavailable";
    dialog.dataset.state = isOver ? "closed" : "wrong";
    message.textContent = describeRefusal(result, labels);
    field.readOnly = isOver;
    field.value = "";
    draw();
  }

  field.addEventListener("input", () => {
    field.value = field.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, PIN_LENGTH);
    delete dialog.dataset.state;
    message.textContent = labels.accessHint;
    draw();
    if (field.value.length === PIN_LENGTH) void submit();
  });
  // A site's keyboard shortcuts see the host, not the field inside it.
  for (const type of ["keydown", "keyup", "keypress"]) {
    shadow.addEventListener(type, (event) => event.stopPropagation());
  }

  function dismiss() {
    remove();
    onDismiss();
  }
  closeButton.addEventListener("click", dismiss);
  // Escape.
  dialog.addEventListener("cancel", dismiss);

  draw();
  document.body.append(host);
  dialog.showModal();
  field.focus();

  return () => {
    if (!removed) remove();
  };
}

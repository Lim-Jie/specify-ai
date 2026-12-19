import type { WidgetPosition } from "@fasterfixes/core";

import {
  createButton,
  createElement,
  createIconButton,
  setIcon,
} from "../dom.js";
import type { Message } from "./transcript.js";

/** Matches the closing animation in the stylesheet. */
const CLOSING_MS = 200;

type LogActions = {
  onSend: (text: string) => void;
  onRestart: () => void;
  onClose: () => void;
};

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

/** Everything that was said, in a panel that slides over the page. */
export function createConversationLog(
  position: WidgetPosition,
  userName: string,
  actions: LogActions,
) {
  const speakers = { user: userName || "You", assistant: "Assistant" };
  const empty = createElement("p", {
    className: "log-empty",
    text: "Nothing has been said yet.",
  });
  const entries = createElement("ol", {
    className: "entries",
    attributes: {
      role: "log",
      // Spoken already: a screen reader would say everything twice.
      "aria-live": "off",
      "aria-label": "Conversation",
      tabindex: "0",
    },
  });

  const input = createElement("input", {
    className: "field",
    attributes: {
      type: "text",
      placeholder: "Type a message",
      "aria-label": "Message",
      autocomplete: "off",
      enterkeyhint: "send",
    },
  });
  const send = createElement("button", {
    className: "icon-button",
    attributes: { type: "submit" },
  });
  setIcon(send, "send", "Send");
  const form = createElement("form", { className: "composer" }, [input, send]);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    actions.onSend(text);
  });

  const element = createElement(
    "div",
    {
      className: "log",
      attributes: {
        role: "dialog",
        "aria-label": "Conversation",
        "data-from": position.includes("right") ? "right" : "left",
      },
    },
    [
      createElement("header", { className: "log-head" }, [
        createElement("h2", { text: "Conversation" }),
        createIconButton("close", "Close the conversation", actions.onClose),
      ]),
      empty,
      entries,
      createElement("footer", { className: "log-foot" }, [
        form,
        createButton(
          { className: "text-button", text: "New conversation" },
          actions.onRestart,
        ),
      ]),
    ],
  );
  const backdrop = createElement("div", { className: "log-backdrop" });
  backdrop.addEventListener("click", actions.onClose);
  element.hidden = backdrop.hidden = true;

  // Stays on the newest words until the User scrolls back.
  let isPinned = true;
  const followNewest = () => {
    if (isPinned) entries.scrollTop = entries.scrollHeight;
  };
  entries.addEventListener("scroll", () => {
    isPinned =
      entries.scrollTop + entries.clientHeight >= entries.scrollHeight - 24;
  });

  const shown = new Map<string, { entry: HTMLElement; words: HTMLElement }>();

  function createEntry({ role, at }: Message) {
    const words = createElement("p");
    const time =
      at === undefined
        ? null
        : createElement("time", {
            text: timeFormat.format(at),
            attributes: { datetime: new Date(at).toISOString() },
          });
    const entry = createElement("li", { className: `entry ${role}` }, [
      role === "note"
        ? null
        : createElement("div", { className: "entry-head" }, [
            createElement("strong", { text: speakers[role] }),
            time,
          ]),
      words,
    ]);
    return { entry, words };
  }

  // Wherever the focus is, and before the site's own shortcuts.
  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    actions.onClose();
  }

  let open = false;
  let closing: ReturnType<typeof setTimeout> | undefined;
  render([]);

  function render(messages: readonly Message[]) {
    const ids = new Set(messages.map(({ id }) => id));
    for (const [id, { entry }] of shown) {
      if (ids.has(id)) continue;
      entry.remove();
      shown.delete(id);
    }
    for (const message of messages) {
      let known = shown.get(message.id);
      if (!known) {
        known = createEntry(message);
        shown.set(message.id, known);
        entries.append(known.entry);
      }
      const { words } = known;
      if (words.textContent !== message.text) words.textContent = message.text;
      words.classList.toggle("live", message.live);
    }
    empty.hidden = messages.length > 0;
    entries.hidden = messages.length === 0;
    followNewest();
  }

  return {
    element,
    backdrop,
    render,
    get isOpen() {
      return open;
    },
    setOpen(next: boolean) {
      if (next === open) return;
      open = next;
      clearTimeout(closing);
      for (const part of [element, backdrop]) {
        part.classList.toggle("closing", !open);
        if (open) part.hidden = false;
      }
      if (!open) {
        window.removeEventListener("keydown", closeOnEscape, true);
        closing = setTimeout(() => {
          element.hidden = backdrop.hidden = true;
        }, CLOSING_MS);
        return;
      }
      window.addEventListener("keydown", closeOnEscape, true);
      isPinned = true;
      followNewest();
      // On a touch screen this would open the keyboard over the words.
      if (window.matchMedia("(pointer: fine)").matches) input.focus();
      else element.querySelector("button")?.focus();
    },
    destroy() {
      clearTimeout(closing);
      window.removeEventListener("keydown", closeOnEscape, true);
      element.remove();
      backdrop.remove();
    },
  };
}

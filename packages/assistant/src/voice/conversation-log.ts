import type { WidgetPosition } from "@workspace/widget-core";
import type { PastConversation } from "@workspace/voice-protocol";

import { createElement, createIconButton, setIcon } from "../dom.js";
import { createConversationPicker } from "./conversation-picker.js";
import { createSheet } from "./sheet.js";
import type { Message } from "./transcript.js";

type LogActions = {
  onSend: (text: string) => void;
  onRestart: () => void;
  onClose: () => void;
  listPast: () => Promise<PastConversation[]>;
  /** Rejects when the conversation cannot be opened. */
  onContinue: (conversation: PastConversation) => Promise<void>;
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
  const picker = createConversationPicker({
    list: actions.listPast,
    onPick: actions.onContinue,
  });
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
    className: "icon-button primary",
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

  const changeSlot = createElement("div", { className: "log-change" });
  const sheet = createSheet(
    {
      className: "log",
      label: "Conversation",
      position,
      onClose: actions.onClose,
    },
    [
      createElement("header", { className: "sheet-head" }, [
        picker.toggle,
        createIconButton("restart", "New conversation", () => {
          picker.close();
          actions.onRestart();
        }),
        createIconButton("close", "Close the conversation", actions.onClose),
      ]),
      picker.panel,
      empty,
      entries,
      createElement("footer", { className: "log-foot" }, [changeSlot, form]),
    ],
  );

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
    const entry = createElement("li", { className: `entry ${role}` }, [
      // Which side it is on says who is speaking, to those who see it.
      role === "note"
        ? null
        : createElement("span", {
            className: "unseen",
            text: `${speakers[role]}: `,
          }),
      words,
    ]);
    if (at !== undefined) entry.title = timeFormat.format(at);
    return { entry, words };
  }

  let hasUserSpoken = false;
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
    const first = messages.find(({ role }) => role === "user");
    picker.setTitle(first?.text ?? null);
    // It made room for the earlier ones only until this one began.
    if (first && !hasUserSpoken) picker.close();
    hasUserSpoken = first !== undefined;
    followNewest();
  }

  return {
    element: sheet.element,
    backdrop: sheet.backdrop,
    /** Over the text box, for the change that waits for a yes. */
    changeSlot,
    render,
    get isOpen() {
      return sheet.isOpen;
    },
    setOpen(open: boolean) {
      if (open === sheet.isOpen) return;
      sheet.setOpen(open);
      if (!open) {
        picker.close();
        return;
      }
      isPinned = true;
      followNewest();
      if (!hasUserSpoken) void picker.open({ quietly: true });
      // On a touch screen this would open the keyboard over the words.
      if (window.matchMedia("(pointer: fine)").matches) input.focus();
      else picker.toggle.focus();
    },
    destroy: sheet.destroy,
  };
}

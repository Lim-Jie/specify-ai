import type { WidgetPosition } from "@workspace/widget-core";
import type { PastConversation } from "@workspace/voice-protocol";

import { createElement, createIconButton, setIcon } from "../dom.js";
import { createConversationPicker } from "./conversation-picker.js";
import { createModelPicker } from "./model-picker.js";
import { createEntries } from "./entries.js";
import { createSheet } from "./sheet.js";
import type { Message } from "./transcript.js";

type LogActions = {
  onModel: (model: string) => void;
  onSend: (text: string) => void;
  onRestart: () => void;
  onClose: () => void;
  listPast: () => Promise<PastConversation[]>;
  /** Rejects when the conversation cannot be opened. */
  onContinue: (conversation: PastConversation) => Promise<void>;
};

/** Everything that was said, in a panel that slides over the page. */
export function createConversationLog(
  position: WidgetPosition,
  userName: string,
  actions: LogActions,
) {
  const picker = createConversationPicker({
    list: actions.listPast,
    onPick: actions.onContinue,
  });
  const empty = createElement("p", {
    className: "log-empty",
    text: "Nothing has been said yet.",
  });
  const entries = createEntries(
    { user: userName || "You", assistant: "Assistant" },
    "Conversation",
  );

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

  const model = createModelPicker({ onPick: actions.onModel });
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
      entries.element,
      createElement("footer", { className: "log-foot" }, [
        changeSlot,
        form,
        model.element,
      ]),
    ],
  );

  let hasUserSpoken = false;
  render([]);

  function render(messages: readonly Message[]) {
    entries.render(messages);
    empty.hidden = messages.length > 0;
    const first = messages.find(({ role }) => role === "user");
    picker.setTitle(first?.text ?? null);
    // It made room for the earlier ones only until this one began.
    if (first && !hasUserSpoken) picker.close();
    hasUserSpoken = first !== undefined;
  }

  return {
    element: sheet.element,
    backdrop: sheet.backdrop,
    /** Over the text box, for the change that waits for a yes. */
    changeSlot,
    model,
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
      entries.pin();
      if (!hasUserSpoken) void picker.open({ quietly: true });
      // On a touch screen this would open the keyboard over the words.
      if (window.matchMedia("(pointer: fine)").matches) input.focus();
      else picker.toggle.focus();
    },
    destroy() {
      model.destroy();
      sheet.destroy();
    },
  };
}

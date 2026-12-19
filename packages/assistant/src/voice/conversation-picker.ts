import type { PastConversation } from "@workspace/voice-protocol";

import { createButton, createElement, createIcon } from "../dom.js";

type PickerInput = {
  list: () => Promise<PastConversation[]>;
  /** Rejects when the conversation cannot be opened. */
  onPick: (conversation: PastConversation) => Promise<void>;
};

const NEW = "New conversation";
const DAY_MS = 24 * 60 * 60 * 1000;
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const dayFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

/** Such as "Today, 3:01 AM". */
export function formatWhen(at: Date, now = new Date()) {
  const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Rounded: a day with a clock change is an hour shorter or longer.
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS);
  const day = ["Today", "Yesterday"][days] ?? dayFormat.format(at);
  return `${day}, ${timeFormat.format(at)}`;
}

/** The name of the open conversation, and under it the ones to go on with. */
export function createConversationPicker({ list, onPick }: PickerInput) {
  const title = createElement("span", { className: "picker-title", text: NEW });
  const toggle = createButton(
    {
      className: "picker",
      attributes: {
        "aria-expanded": "false",
        title: "Continue an earlier conversation",
      },
    },
    () => (panel.hidden ? void open() : close()),
    [title, createIcon("collapse", 16)],
  );
  const status = createElement("p", {
    className: "past-status",
    attributes: { role: "status" },
  });
  const rows = createElement("ul", { className: "past-list" });
  const panel = createElement(
    "section",
    {
      className: "past",
      attributes: { "aria-label": "Earlier conversations" },
    },
    [
      createElement("h3", { text: "Continue an earlier conversation" }),
      rows,
      status,
    ],
  );
  panel.hidden = true;
  // Each time it opens, the answer to the time before is void.
  let visit = 0;

  function say(text: string) {
    status.textContent = text;
    status.hidden = !text;
  }

  function close() {
    visit += 1;
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }

  function createRow(conversation: PastConversation) {
    const row = createButton({ className: "past-row" }, () => void pick(), [
      createElement("span", {
        className: "past-title",
        text: conversation.title,
      }),
      createElement("span", {
        className: "past-when",
        text: formatWhen(new Date(conversation.lastActivityAt)),
      }),
    ]);
    async function pick() {
      const mine = visit;
      say("Opening the conversation.");
      rows.inert = true;
      try {
        await onPick(conversation);
        if (mine === visit) close();
      } catch {
        if (mine === visit) {
          say("This conversation could not be opened. Try again.");
        }
      } finally {
        rows.inert = false;
      }
    }
    return createElement("li", {}, [row]);
  }

  /** `quietly`: nobody asked for it, so it stays away when there is nothing. */
  async function open({ quietly = false } = {}) {
    visit += 1;
    const mine = visit;
    rows.replaceChildren();
    say("Loading.");
    if (!quietly) {
      panel.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
    }
    const past = await list().catch(() => null);
    if (mine !== visit) return;
    if (quietly && !past?.length) return;
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    rows.replaceChildren(...(past ?? []).map(createRow));
    if (!past) say("Earlier conversations could not be loaded.");
    else say(past.length === 0 ? "There are no earlier conversations." : "");
  }

  return {
    toggle,
    panel,
    open,
    close,
    /** Null for a conversation in which the User has not said anything. */
    setTitle(text: string | null) {
      const next = text ?? NEW;
      if (title.textContent !== next) title.textContent = next;
    },
  };
}

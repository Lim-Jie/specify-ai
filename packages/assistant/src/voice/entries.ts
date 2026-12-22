import { createElement } from "../dom.js";
import type { Message } from "./transcript.js";

/** Further than this from the end, the User has scrolled back to read. */
const NEAR_END = 24;

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

/** What was said, which stays on the newest words until the User scrolls back. */
export function createEntries(
  speakers: { user: string; assistant: string },
  label: string,
) {
  const element = createElement("ol", {
    className: "entries",
    attributes: {
      role: "log",
      // Spoken already: a screen reader would say everything twice.
      "aria-live": "off",
      "aria-label": label,
      tabindex: "0",
    },
  });
  const shown = new Map<string, { entry: HTMLElement; words: HTMLElement }>();
  let isPinned = true;

  element.addEventListener("scroll", () => {
    isPinned =
      element.scrollTop + element.clientHeight >=
      element.scrollHeight - NEAR_END;
  });

  function followNewest() {
    if (isPinned) element.scrollTop = element.scrollHeight;
  }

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

  return {
    element,
    render(messages: readonly Message[]) {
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
          element.append(known.entry);
        }
        const { words } = known;
        if (words.textContent !== message.text) {
          words.textContent = message.text;
        }
        words.classList.toggle("live", message.live);
      }
      element.hidden = messages.length === 0;
      followNewest();
    },
    followNewest,
    /** Back to the newest words, wherever the User had scrolled. */
    pin() {
      isPinned = true;
      followNewest();
    },
  };
}

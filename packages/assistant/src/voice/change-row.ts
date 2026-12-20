import { createButton, createElement, createIconButton } from "../dom.js";
import { createChangePicture } from "./change-picture.js";
import type { Draft } from "./drafts.js";
import type { CommentSubject } from "./feedback.js";

type RowActions = {
  onOpen: () => void;
  onSend: () => void;
  onDiscard: () => void;
};

/** One line about the change that waits for a yes: only how it should be. */
export function createChangeRow(actions: RowActions) {
  const picture = createChangePicture();
  const title = createElement("span", { className: "change-title" });
  const about = createElement("span", { className: "change-about" });
  const open = createButton(
    {
      className: "change-open",
      attributes: { title: "See the whole change" },
    },
    actions.onOpen,
    [
      picture.element,
      createElement("span", { className: "change-words" }, [title, about]),
    ],
  );
  const send = createIconButton("check", "Send", actions.onSend, "primary");
  const discard = createIconButton("close", "Discard", actions.onDiscard);
  const element = createElement(
    "section",
    {
      className: "change-row",
      attributes: { "aria-label": "Suggested change" },
    },
    [open, send, discard],
  );
  let subject: CommentSubject | null = null;

  return {
    element,
    /** `note` takes the place of the description, such as "Sending". */
    render(
      draft: Draft<CommentSubject>,
      { note, isError }: { note: string | null; isError: boolean },
    ) {
      title.textContent = draft.content.title;
      about.textContent = note ?? draft.content.comment;
      about.toggleAttribute("data-error", isError);
      send.hidden = discard.hidden = draft.status !== "open";
      if (draft.subject === subject) return;
      subject = draft.subject;
      // Without a suggestion there is only a picture of how it is now.
      const { suggestion } = subject;
      picture.set(
        suggestion && {
          blob: suggestion.after,
          size: suggestion.size,
          focus: suggestion.focus,
        },
      );
    },
    destroy() {
      picture.destroy();
      element.remove();
    },
  };
}

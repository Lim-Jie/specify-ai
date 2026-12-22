import { createButton, createElement, createIcon } from "../dom.js";
import { createChangePicture } from "./change-picture.js";
import type { Draft } from "./drafts.js";
import type { CommentSubject } from "./feedback.js";

type RowActions = {
  onOpen: () => void;
  onSend: () => void;
  onDiscard: () => void;
};

/**
 * The change that waits for an answer: what it is, and yes or no. A press on
 * it opens the whole change. Once answered, it closes into that.
 */
export function createChangeRow(actions: RowActions) {
  const picture = createChangePicture();
  const badge = createElement("span", { className: "change-badge" });
  const note = createElement("span", { className: "change-note" });
  const title = createElement("span", { className: "change-title" });
  const open = createButton(
    {
      className: "change-open",
      attributes: { title: "See the whole change" },
    },
    actions.onOpen,
    [
      createElement("span", { className: "change-look" }, [
        picture.element,
        badge,
      ]),
      createElement("span", { className: "change-words" }, [title, note]),
    ],
  );
  const answers = createElement("div", { className: "change-answers" }, [
    createButton({ text: "Discard" }, actions.onDiscard),
    createButton({ className: "send", text: "Accept" }, actions.onSend),
  ]);
  const element = createElement(
    "section",
    {
      className: "change-row",
      attributes: { "aria-label": "Suggested change" },
    },
    [open, answers],
  );
  let subject: CommentSubject | null = null;

  return {
    element,
    /** `text` says where it stands, or what went wrong. */
    render(
      draft: Draft<CommentSubject>,
      { text, isError }: { text: string; isError: boolean },
    ) {
      const { status } = draft;
      element.dataset.status = status;
      title.textContent = draft.content.title;
      note.textContent = text;
      note.toggleAttribute("data-error", isError);
      answers.hidden = status !== "open";
      open.disabled = status !== "open";
      badge.replaceChildren(
        createIcon(status === "discarded" ? "close" : "check", 11),
      );
      badge.hidden = status !== "saved" && status !== "discarded";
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

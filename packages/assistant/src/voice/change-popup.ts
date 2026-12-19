import { DEFAULT_LABELS } from "@fasterfixes/core";
import type { ViewerPicture } from "@fasterfixes/widget/internal";

import { createElement, createIconButton } from "../dom.js";
import type { Draft } from "./drafts.js";
import type { CommentSubject } from "./feedback.js";
import { createChangeList } from "./change-list.js";
import { createPopupPicture } from "./popup-picture.js";
import type { Picture } from "./popup-picture.js";
import { PageError } from "./rpc-reply.js";

type PopupActions = {
  onSend: (id: string) => Promise<void>;
  onDiscard: (id: string) => void;
  /** A picture was pressed; the others are its pair. */
  onEnlarge: (pictures: ViewerPicture[], index: number) => void;
};

const QUESTION = "Send this change?";
const STATUS_WORDS: Record<Draft<unknown>["status"], string> = {
  open: QUESTION,
  saving: "Sending",
  saved: "Sent",
  discarded: "",
};
const SENT_SHOWN_MS = 1600;

function sharedArea(one: DOMRect, other: DOMRect) {
  const width =
    Math.min(one.right, other.right) - Math.max(one.left, other.left);
  const height =
    Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
  return Math.max(0, width) * Math.max(0, height);
}

/** The page as it is, and for a suggestion the page as it could be. */
function picturesOf({
  screenshot,
  selection,
  suggestion,
}: CommentSubject): Picture[] {
  if (!suggestion) {
    return [
      {
        blob: screenshot,
        size: selection?.viewport ?? null,
        focus: selection?.element ?? null,
      },
    ];
  }
  // Both close up on the same spot, or they could not be compared.
  const { before, after, focus, size } = suggestion;
  return [before, after].map((blob) => ({ blob, size, focus }));
}

/** Asks whether to send the change the assistant has just written down. */
export function createChangePopup({
  onSend,
  onDiscard,
  onEnlarge,
}: PopupActions) {
  const element = createElement("section", {
    className: "popup",
    attributes: { role: "dialog", "aria-label": QUESTION },
  });
  element.hidden = true;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let shown: {
    id: string;
    subject?: CommentSubject;
    pictures: ReturnType<typeof createPopupPicture>[];
    setSubject: (subject: CommentSubject) => void;
    setStatus: (status: Draft<unknown>["status"]) => void;
  } | null = null;

  function hide() {
    clearTimeout(hideTimer);
    shown?.pictures.forEach((picture) => picture.destroy());
    shown = null;
    element.hidden = true;
    element.replaceChildren();
  }

  function show({ id, subject, content }: Draft<CommentSubject>) {
    hide();
    const error = createElement("p", {
      className: "popup-error",
      attributes: { role: "alert" },
    });
    error.hidden = true;
    const question = createElement("p", {
      className: "popup-question",
      text: QUESTION,
      attributes: { role: "status" },
    });
    const send = createIconButton(
      "check",
      "Send",
      () => {
        error.hidden = true;
        onSend(id).catch((reason: unknown) => {
          error.textContent =
            reason instanceof PageError
              ? reason.message
              : "The change could not be sent. Try again.";
          error.hidden = false;
        });
      },
      "confirm",
    );
    const discard = createIconButton("close", "Discard", () => onDiscard(id));

    const column = createElement("div", { className: "popup-pictures" });
    const onMissing = () => {
      column.hidden = pictures.every((picture) => picture.element.hidden);
    };
    const enlarge = (pressed: string) => {
      const made = pictures.flatMap(({ name, url }) =>
        url ? [{ name, url }] : [],
      );
      onEnlarge(
        made,
        made.findIndex(({ name }) => name === pressed),
      );
    };
    const names = subject.suggestion ? ["Before", "After"] : [""];
    const pictures = names.map((name) =>
      createPopupPicture({
        label: DEFAULT_LABELS.enlargePicture(name),
        name,
        onPress: () => enlarge(name),
        onMissing,
      }),
    );
    column.append(...pictures.map((picture) => picture.element));
    const values = createElement("div", { className: "popup-values" });

    shown = {
      id,
      pictures,
      setSubject(next) {
        if (shown?.subject === next) return;
        if (shown) shown.subject = next;
        picturesOf(next).forEach((picture, index) =>
          pictures[index]?.set(picture),
        );
        values.replaceChildren(
          ...(next.suggestion
            ? [createChangeList(next.suggestion.changes)]
            : []),
        );
      },
      setStatus(status) {
        send.hidden = discard.hidden = status !== "open";
        question.textContent = STATUS_WORDS[status];
      },
    };
    element.append(
      column,
      createElement("div", { className: "popup-text" }, [
        createElement("div", { className: "popup-head" }, [
          question,
          send,
          discard,
        ]),
        createElement("h2", { text: content.title }),
        createElement("p", {
          className: "popup-description",
          text: content.comment,
          attributes: { tabindex: "0" },
        }),
        values,
        error,
      ]),
    );
    element.hidden = false;
  }

  /** Takes the other edge of the window if this one hides more of `box`. */
  function keepOff(box: DOMRect | null) {
    delete element.dataset.flipped;
    if (!box) return;
    const hiddenHere = sharedArea(element.getBoundingClientRect(), box);
    if (hiddenHere === 0) return;
    element.dataset.flipped = "true";
    const hiddenThere = sharedArea(element.getBoundingClientRect(), box);
    if (hiddenThere >= hiddenHere) delete element.dataset.flipped;
  }

  return {
    element,
    keepOff,
    /** Shows a new draft off `subjectBox`, or the next step of the one on screen. */
    render(draft: Draft<CommentSubject>, subjectBox: DOMRect | null) {
      if (shown?.id !== draft.id) {
        show(draft);
        keepOff(subjectBox);
      }
      shown?.setSubject(draft.subject);
      shown?.setStatus(draft.status);
      if (draft.status === "discarded") hide();
      if (draft.status === "saved") hideTimer = setTimeout(hide, SENT_SHOWN_MS);
    },
    hide,
  };
}

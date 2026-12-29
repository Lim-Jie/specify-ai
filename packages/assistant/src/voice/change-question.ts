import type { WidgetPosition } from "@workspace/widget-core";
import type { ViewerPicture } from "@workspace/widget/internal";

import { createChangeRow } from "./change-row.js";
import { createChangeSheet } from "./change-sheet.js";
import type { Draft } from "./drafts.js";
import type { CommentSubject } from "./feedback.js";
import { PageError } from "./rpc-reply.js";

type QuestionActions = {
  onSend: (id: string) => Promise<void>;
  onDiscard: (id: string) => void;
  /** The whole change is about to open over everything else. */
  onOpen: () => void;
  /** The User wants to see the change on the page. */
  onShow: () => void;
  onEnlarge: (pictures: ViewerPicture[], index: number) => void;
  /** True while something over the slideover takes the keys. */
  isCovered: () => boolean;
};

const TITLES: Record<Draft<unknown>["status"], string> = {
  open: "Accept this change?",
  saving: "Sending",
  saved: "Accepted and sent",
  discarded: "Change discarded",
};
const ANSWER_SHOWN_MS = 1800;

/**
 * Asks whether to send the change the assistant has just written down: what it
 * is with a yes and a no, and on a press all of it in a slideover.
 */
export function createChangeQuestion(
  position: WidgetPosition,
  actions: QuestionActions,
) {
  let current: Draft<CommentSubject> | null = null;
  let problem: string | null = null;
  /** What was looked at for a picture last, and whether it goes without. */
  let looked: CommentSubject | null = null;
  let isBare = false;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  function send() {
    if (!current) return;
    const { id } = current;
    problem = null;
    actions.onSend(id).catch((reason: unknown) => {
      if (current?.id !== id) return;
      problem =
        reason instanceof PageError
          ? reason.message
          : "The change could not be sent. Try again.";
      show(current);
    });
  }

  function discard() {
    if (current) actions.onDiscard(current.id);
  }

  const row = createChangeRow({
    onOpen() {
      actions.onOpen();
      sheet.setOpen(true);
    },
    onSend: send,
    onDiscard: discard,
  });
  row.element.hidden = true;
  const sheet = createChangeSheet(position, {
    onSend: send,
    onDiscard: discard,
    onClose: () => sheet.setOpen(false),
    onShow() {
      sheet.setOpen(false);
      actions.onShow();
    },
    onEnlarge: actions.onEnlarge,
    isCovered: actions.isCovered,
  });

  function lookForPicture(subject: CommentSubject) {
    if (looked === subject) return;
    looked = subject;
    isBare = false;
    void subject.screenshot.then((picture) => {
      if (picture || looked !== subject) return;
      isBare = true;
      if (current) show(current);
    });
  }

  function show(draft: Draft<CommentSubject>) {
    const title = TITLES[draft.status];
    const isOpen = draft.status === "open";
    const hint = isBare ? "No picture could be made." : "See the whole change";
    row.render(draft, {
      text: isOpen ? (problem ?? hint) : title,
      isError: isOpen && problem !== null,
    });
    sheet.render(draft, { title, problem });
  }

  function hide() {
    clearTimeout(hideTimer);
    current = null;
    problem = null;
    sheet.setOpen(false);
    row.element.hidden = true;
  }

  return {
    row: row.element,
    sheet,
    render(draft: Draft<CommentSubject>) {
      clearTimeout(hideTimer);
      if (current?.id !== draft.id) problem = null;
      current = draft;
      row.element.hidden = false;
      lookForPicture(draft.subject);
      show(draft);
      if (draft.status !== "saved" && draft.status !== "discarded") return;
      if (draft.status === "discarded") sheet.setOpen(false);
      hideTimer = setTimeout(hide, ANSWER_SHOWN_MS);
    },
    hide,
    destroy() {
      hide();
      row.destroy();
      sheet.destroy();
    },
  };
}

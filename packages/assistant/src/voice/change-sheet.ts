import { DEFAULT_LABELS } from "@workspace/widget-core";
import type { WidgetPosition } from "@workspace/widget-core";
import { createCompareCard } from "@workspace/widget/internal";
import type { ViewerPicture } from "@workspace/widget/internal";

import { createButton, createElement, createIconButton } from "../dom.js";
import type { Draft } from "./drafts.js";
import type { CommentSubject } from "./feedback.js";
import { createSheet } from "./sheet.js";

type SheetActions = {
  onSend: () => void;
  onDiscard: () => void;
  onClose: () => void;
  /** The words were pressed, to see the change on the page. */
  onShow: () => void;
  onEnlarge: (pictures: ViewerPicture[], index: number) => void;
  isCovered: () => boolean;
};

/** The whole change, as before and after, the way the list shows sent ones. */
export function createChangeSheet(
  position: WidgetPosition,
  actions: SheetActions,
) {
  const heading = createElement("h2", { className: "sheet-title" });
  const body = createElement("div", { className: "change-body" });
  const error = createElement("p", {
    className: "change-error",
    attributes: { role: "alert" },
  });
  const buttons = createElement("div", { className: "change-buttons" }, [
    createButton({ className: "button", text: "Discard" }, actions.onDiscard),
    createButton(
      { className: "button primary", text: "Accept" },
      actions.onSend,
    ),
  ]);
  const closeButton = createIconButton("close", "Close", actions.onClose);
  const sheet = createSheet(
    {
      className: "change-sheet",
      label: "Suggested change",
      position,
      onClose: actions.onClose,
      isCovered: actions.isCovered,
    },
    [
      createElement("header", { className: "sheet-head" }, [
        heading,
        closeButton,
      ]),
      body,
      createElement("footer", { className: "change-foot" }, [error, buttons]),
    ],
  );

  let latest: Draft<CommentSubject> | null = null;
  let subject: CommentSubject | null = null;
  let urls: string[] = [];

  function release() {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls = [];
  }

  /** Once its pictures are made, so the card before it stays until then. */
  async function showCard({ id, content, ...draft }: Draft<CommentSubject>) {
    if (subject === draft.subject) return;
    const shown = (subject = draft.subject);
    const { suggestion, selection, said } = shown;
    const [before, after] = await Promise.all([
      shown.screenshot,
      suggestion?.after ?? null,
    ]);
    if (subject !== shown) return;
    release();
    const urlOf = (blob: Blob | null) => {
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      urls.push(url);
      return url;
    };
    body.replaceChildren(
      createCompareCard(document, {
        item: {
          id,
          currentState: said.currentState,
          suggestedChanges: suggestion?.changes,
          screenshotUrl: urlOf(before),
          screenshotAfterUrl: urlOf(after),
          metadata: {
            // Both close up on the same spot, or they could not be compared.
            selection: suggestion
              ? { viewport: suggestion.size, element: suggestion.focus }
              : selection,
          },
        },
        says: `${content.title}\n\n${content.comment}`,
        labels: DEFAULT_LABELS,
        onSelect: actions.onShow,
        onEnlarge: actions.onEnlarge,
      }),
    );
  }

  return {
    element: sheet.element,
    backdrop: sheet.backdrop,
    get isOpen() {
      return sheet.isOpen;
    },
    render(
      draft: Draft<CommentSubject>,
      { title, problem }: { title: string; problem: string | null },
    ) {
      latest = draft;
      heading.textContent = title;
      error.textContent = problem;
      error.hidden = !problem;
      buttons.hidden = draft.status !== "open";
      if (sheet.isOpen) void showCard(draft);
    },
    setOpen(open: boolean) {
      if (open === sheet.isOpen) return;
      sheet.setOpen(open);
      if (!open) return;
      if (latest) void showCard(latest);
      closeButton.focus();
    },
    destroy() {
      subject = null;
      release();
      sheet.destroy();
    },
  };
}

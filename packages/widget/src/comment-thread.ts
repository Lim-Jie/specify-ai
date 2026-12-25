import type {
  FeedbackClient,
  FeedbackItem,
  Labels,
} from "@workspace/widget-core";

import { createActionButton } from "./popover-shell.js";

export type CommentThread = {
  readonly element: HTMLElement;
  /** Shows the comments of this Feedback, read again from the server. */
  show: (item: FeedbackItem) => void;
};

/**
 * The comments under a Feedback in its popover: the team's and every
 * Reviewer's, with a box to add one and a delete on the Reviewer's own. All
 * text is set as text, never as markup.
 */
export function createCommentThread(
  document: Document,
  labels: Labels,
  client: Pick<FeedbackClient, "getComments" | "addComment" | "deleteComment">,
  reviewerToken: string,
): CommentThread {
  const element = document.createElement("div");
  element.className = "thread";
  const list = document.createElement("ul");
  const input = document.createElement("textarea");
  input.className = "textarea";
  // Also its accessible name: HTML-AAM falls back to the placeholder.
  input.placeholder = labels.commentPlaceholder;
  const note = document.createElement("p");
  const send = createActionButton(document, labels.commentButton, "primary");
  element.append(list, input, note, send);

  let feedbackId = "";

  // After every write, failed or not: the note says which, the list reloads.
  function settle(failed?: unknown) {
    note.textContent = failed ? labels.errorMessage : labels.commentNotice;
    send.disabled = false;
    void load();
  }

  async function load() {
    const shown = feedbackId;
    const comments = await client
      .getComments(shown, reviewerToken)
      .catch(() => []);
    if (shown !== feedbackId) return;
    list.replaceChildren(
      ...comments.map((comment) => {
        const row = document.createElement("li");
        const author = document.createElement("b");
        author.textContent = comment.author;
        row.append(author, comment.body ?? labels.commentDeleted);
        if (comment.mine) {
          const remove = createActionButton(
            document,
            labels.deleteButton,
            "secondary",
          );
          remove.onclick = () => {
            client
              .deleteComment(shown, comment.id, reviewerToken)
              .then(() => settle(), settle);
          };
          row.append(remove);
        }
        return row;
      }),
    );
  }

  send.onclick = () => {
    const body = input.value.trim();
    if (!body) return;
    send.disabled = true;
    client.addComment(feedbackId, body, reviewerToken).then(() => {
      input.value = "";
      settle();
    }, settle);
  };

  return {
    element,
    show(item) {
      feedbackId = item.id;
      list.replaceChildren();
      input.value = "";
      settle();
    },
  };
}

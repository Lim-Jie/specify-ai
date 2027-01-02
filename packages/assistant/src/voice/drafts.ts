import type { RequestType } from "@workspace/voice-protocol";

import { PageError } from "./rpc-reply.js";

/** What the User is asked about, and the kind the board files it under. */
export type DraftContent = {
  title: string;
  comment: string;
  requestType: RequestType;
};

export type Draft<Subject> = {
  id: string;
  subject: Subject;
  content: DraftContent;
  status: "open" | "saving" | "saved" | "discarded";
  /** The comment it has become. */
  feedbackId?: string;
};

type DraftsInput<Subject> = {
  /** Sends the comment and answers its Feedback id. */
  save: (
    subject: Subject,
    content: DraftContent,
    draftId: string,
  ) => Promise<string>;
  onChange: (draft: Draft<Subject>) => void;
};

/**
 * The one comment waiting for a yes. It can be answered by voice and by hand at
 * the same moment, so a second save gets the first one's result.
 */
export function createDrafts<Subject>({
  save,
  onChange,
}: DraftsInput<Subject>) {
  let count = 0;
  let current: Draft<Subject> | null = null;
  let saving: Promise<string> | null = null;

  function find(id: string) {
    if (current?.id !== id || current.status === "discarded") {
      throw new PageError(
        "not_found",
        "This draft is no longer open. Make a new one.",
      );
    }
    return current;
  }

  function update(draft: Draft<Subject>, change: Partial<Draft<Subject>>) {
    Object.assign(draft, change);
    onChange(draft);
  }

  async function send(draft: Draft<Subject>) {
    update(draft, { status: "saving" });
    try {
      const feedbackId = await save(draft.subject, draft.content, draft.id);
      update(draft, { status: "saved", feedbackId });
      return feedbackId;
    } catch (error) {
      update(draft, { status: "open" });
      throw error;
    }
  }

  return {
    get current() {
      return current;
    },
    /** Replaces the draft on screen. */
    open(subject: Subject, content: DraftContent) {
      count += 1;
      // The time keeps a name from before a page load from matching this one.
      const id = `draft-${Date.now().toString(36)}-${count}`;
      current = { id, subject, content, status: "open" };
      saving = null;
      onChange(current);
      return current;
    },
    /** The same comment about something that looks different by now. */
    revise(subject: Subject) {
      if (current?.status === "open") update(current, { subject });
    },
    save(id: string): Promise<string> {
      const draft = find(id);
      if (!saving) {
        saving = send(draft);
        const attempt = saving;
        attempt.catch(() => {
          if (saving === attempt) saving = null;
        });
      }
      return saving;
    },
    discard(id: string) {
      const draft = find(id);
      if (draft.status !== "open") {
        throw new PageError("refused", "This comment is already saved.");
      }
      update(draft, { status: "discarded" });
    },
  };
}

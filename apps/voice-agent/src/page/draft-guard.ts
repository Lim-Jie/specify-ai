export type Draft = {
  id: string;
  title: string;
  comment: string;
  /** About changes on show, so it is gone when they are. */
  hasChanges: boolean;
  /** What else the User asked for and has no draft yet. */
  stillToDo?: string;
};

/**
 * Send or Discard on the screen, instead of an answer aloud, or `lost` when the
 * User left the page that the draft was on.
 */
export type Press = {
  draft: Draft;
  decision: "saved" | "discarded" | "lost";
};

/**
 * Nothing is sent that the User could not have answered: a draft can be sent
 * only once a message of theirs reached Claude after the draft was made.
 * Whether that message meant yes is for Claude to judge.
 */
export class DraftGuard {
  #draft: Draft | null = null;
  #answered = false;
  #outdated = false;
  /** Every draft nobody has decided on, one that was replaced included. */
  readonly #undecided = new Map<string, Draft>();
  #presses: Press[] = [];

  get draft() {
    return this.#draft;
  }

  get canSave() {
    return this.#draft !== null && this.#answered && !this.#outdated;
  }

  get isOutdated() {
    return this.#outdated;
  }

  /** The newest one Claude does not know about. */
  get lastPress() {
    return this.#presses.at(-1);
  }

  /** A new draft needs a new answer. */
  opened(draft: Draft) {
    this.#draft = draft;
    this.#undecided.set(draft.id, draft);
    this.#answered = false;
    this.#outdated = false;
  }

  /** Its words may no longer fit what is on show. */
  outdated() {
    this.#outdated = this.#draft !== null;
  }

  /** Nothing is on show any more. */
  withdrawn() {
    if (this.#draft?.hasChanges) this.closed(this.#draft.id);
  }

  userSpoke() {
    if (this.#draft !== null) this.#answered = true;
  }

  /** The User decided on the screen, or can no longer do so. */
  pressed(draftId: string, decision: Press["decision"]) {
    const draft = this.#undecided.get(draftId);
    // Claude decided on it at the same moment, and says so itself.
    if (!draft) return;
    this.closed(draftId);
    this.#presses.push({ draft, decision });
  }

  /** Claude decided, for the User. */
  closed(draftId: string) {
    this.#undecided.delete(draftId);
    // The User may have pressed the button as well. Claude tells them anyway.
    this.#presses = this.#presses.filter(({ draft }) => draft.id !== draftId);
    if (this.#draft?.id !== draftId) return;
    this.#draft = null;
    this.#answered = false;
    this.#outdated = false;
  }

  /** Claude is told about these now. */
  takePresses() {
    const presses = this.#presses;
    this.#presses = [];
    return presses;
  }
}

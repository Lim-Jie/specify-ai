export type Draft = {
  id: string;
  title: string;
  comment: string;
  /** About changes on show, so it is gone when they are. */
  hasChanges: boolean;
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

  get draft() {
    return this.#draft;
  }

  get canSave() {
    return this.#draft !== null && this.#answered && !this.#outdated;
  }

  get isOutdated() {
    return this.#outdated;
  }

  /** A new draft needs a new answer. */
  opened(draft: Draft) {
    this.#draft = draft;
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

  closed(draftId: string) {
    if (this.#draft?.id !== draftId) return;
    this.#draft = null;
    this.#answered = false;
    this.#outdated = false;
  }
}

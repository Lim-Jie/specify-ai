/** What OpenAI's sign-in answered, or that it did not. Never holds a token. */
export class ChatGptRequestError extends Error {
  constructor(
    /** Null when no answer came at all. */
    readonly status: number | null,
    /** OpenAI's own word for it, such as `invalid_grant`. */
    readonly reason: string | null,
  ) {
    super(
      `OpenAI's sign-in answered ${String(status ?? "nothing")}${reason ? ` (${reason})` : ""}.`,
    );
    this.name = "ChatGptRequestError";
  }
}

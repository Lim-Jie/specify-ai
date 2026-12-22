import type { PageContext, SuggestedChange } from "@workspace/voice-protocol";
import { PAGE_RPC } from "@workspace/voice-protocol";

import type { PageClient } from "../page/page-client.js";
import type { Ask, ClaudeBrain } from "./claude-brain.js";
import type { ClaudeLogin } from "./claude-options.js";
import { buildTaskPrompt } from "./developer-prompt.js";
import { spokenFailure } from "./spoken-failure.js";

/** A whole new section takes about half a minute to write. */
const LONGEST_TASK_MS = 90_000;

export type DeveloperRequest = { task: string; ref: string | undefined };

export type DeveloperAnswer =
  | { kind: "done"; changes: SuggestedChange[]; report: string }
  | { kind: "failed"; message: string };

type DeveloperInput = {
  brain: Pick<ClaudeBrain, "ask" | "warmUp" | "close">;
  /** How its Claude signs in, which decides what a failure is called. */
  login: ClaudeLogin["kind"] | null;
  page: Pick<PageClient, "request">;
  /** Lights its ball on the User's screen. */
  onBusy: (busy: boolean) => void;
};

/**
 * The Consultant's colleague: a Claude of its own, with its own memory and its
 * own tools. It only ever talks to the Consultant.
 */
export class Developer {
  readonly #input: DeveloperInput;

  constructor(input: DeveloperInput) {
    this.#input = input;
  }

  warmUp() {
    this.#input.brain.warmUp();
  }

  close() {
    return this.#input.brain.close();
  }

  async help(
    { task, ref, model }: DeveloperRequest & Pick<Ask, "model">,
    signal: AbortSignal,
  ): Promise<DeveloperAnswer> {
    const { brain, page, onBusy } = this.#input;
    onBusy(true);
    try {
      // Saves it a step, and the page takes its picture of "before" meanwhile.
      const seen = ref ? await page.request(PAGE_RPC.inspect, { ref }) : null;
      if (seen?.ok === false && seen.code === "not_framed") {
        return {
          kind: "failed",
          message:
            "Nothing can be tried on this site, since it can't be shown twice. Write the change up with draft_comment instead.",
        };
      }
      const { changes, comments } = await this.#readShown();
      let report = "";
      const outcome = await brain.ask({
        model,
        prompt: () =>
          buildTaskPrompt({
            task,
            ref,
            element: seen?.ok ? seen.data.description : null,
            changes,
            comments,
          }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(LONGEST_TASK_MS)]),
        onText: (text) => {
          report += text;
        },
        // Only what it says at the end is its answer.
        onToolStart: () => {
          report = "";
        },
      });
      if (outcome.kind === "failed") {
        return {
          kind: "failed",
          message: spokenFailure(outcome.failure, this.#input.login),
        };
      }
      return {
        kind: "done",
        changes: (await this.#readShown()).changes,
        report:
          outcome.kind === "interrupted" ? "It was cut short." : report.trim(),
      };
    } finally {
      onBusy(false);
    }
  }

  /** The page knows best: the User may have changed or undone things by hand. */
  async #readShown(): Promise<Pick<PageContext, "changes" | "comments">> {
    const reply = await this.#input.page.request(PAGE_RPC.context, {});
    return reply.ok ? reply.data : { changes: [], comments: [] };
  }
}

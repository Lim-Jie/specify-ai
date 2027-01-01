import type { inngest } from "@/server/inngest";
import {
  buildEvent,
  feedbackStatusChangedEvent,
} from "@/server/inngest/events";
import type { GetStepTools } from "inngest";
import { prismaStatusConvergence } from "./_prisma-status-convergence";
import {
  applyObservedIssueState,
  type ApplyObservedIssueStateInput,
  type TrackerAdapter,
} from "./apply-observed-issue-state";
import { convergeTracker, type TrackerWriter } from "./converge-tracker";
import type {
  MirroringTracker,
  StatusChangedEventData,
  StatusConvergence,
} from "./update-status";

/**
 * Apply an observed Issue state in an Inngest function. A retry of the whole
 * decision would find the Status already written and say nothing, so what
 * follows the write is a step of its own, tried again until it succeeds: the
 * event of the change, or the push of a Status a User set meanwhile.
 */
export async function syncObservedIssueState<T extends MirroringTracker>(
  input: ApplyObservedIssueStateInput<T>,
  adapter: TrackerAdapter<T> & TrackerWriter<T>,
  step: Pick<GetStepTools<typeof inngest>, "run" | "sendEvent">,
  convergence: StatusConvergence = prismaStatusConvergence(),
) {
  const { outcome, events } = await step.run("apply-issue-state", async () => {
    const events: StatusChangedEventData[] = [];
    const outcome = await applyObservedIssueState(input, adapter, {
      ...convergence,
      sendEvents: (changes) => void events.push(...changes),
    });
    return { outcome, events };
  });

  if (events.length > 0) {
    await step.sendEvent(
      "announce-status-change",
      events.map((data) => buildEvent(feedbackStatusChangedEvent, data)),
    );
  }

  if ("skipped" in outcome && outcome.skipped === "feedback_moved_on") {
    const { feedbackId } = outcome;
    return step.run("converge-tracker", () =>
      convergeTracker({ feedbackId }, adapter, convergence),
    );
  }

  return outcome;
}

import type { SuggestedChange } from "@workspace/voice-protocol";
import { tool } from "@anthropic-ai/claude-agent-sdk";
import { PAGE_RPC } from "@workspace/voice-protocol";

import type { PageClient } from "./page-client.js";
import type { ToolUse } from "./tool-replies.js";
import {
  createReadPageTool,
  createToolReplies,
  describeChanges,
  Ref,
  untrusted,
} from "./tool-replies.js";

type DeveloperToolsInput = {
  page: Pick<PageClient, "request">;
  onToolUsed: (use: ToolUse) => void;
};

function onShow(changes: readonly SuggestedChange[]) {
  return changes.length === 0
    ? "Nothing is changed any more."
    : `All that is changed now:\n${untrusted(describeChanges(changes))}`;
}

/** What the Developer may do: look, and try things on the copy. */
export function createDeveloperTools({
  page,
  onToolUsed,
}: DeveloperToolsInput) {
  const replies = createToolReplies(({ name, text }) => {
    onToolUsed({ name, text: `Developer: ${text}` });
  });
  const { done, failed } = replies;

  return [
    createReadPageTool(page, replies),
    tool(
      "inspect_element",
      "See one element up close: its HTML with a ref for each part, its size, its looks, its parent, what stands beside it, and the colours the site has names for.",
      { ref: Ref },
      async (params) => {
        const reply = await page.request(PAGE_RPC.inspect, params);
        if (!reply.ok) return failed("inspect_element", reply);
        return done(
          "inspect_element",
          `Inspected ${params.ref}`,
          untrusted(reply.data.description),
        );
      },
    ),
    tool(
      "try_changes",
      "Change the copy of the page. The reviewer sees it at once. All edits of one call are done together or not at all, so put everything that belongs together in one call.",
      { edits: PAGE_RPC.tryChanges.params.shape.edits },
      async (params) => {
        const reply = await page.request(PAGE_RPC.tryChanges, params);
        if (!reply.ok) return failed("try_changes", reply);
        const { changes, added } = reply.data;
        const refs = added.map(({ ref, label }) => `${ref} ${label}`);
        return done(
          "try_changes",
          `Tried:\n${describeChanges(changes)}`,
          [
            onShow(changes),
            ...(refs.length > 0
              ? [`Refs of what you added:\n${untrusted(refs.join("\n"))}`]
              : []),
          ].join("\n"),
        );
      },
    ),
    tool(
      "undo_changes",
      "Take back the last try_changes, or everything tried on this page.",
      PAGE_RPC.undoChanges.params.shape,
      async (params) => {
        const reply = await page.request(PAGE_RPC.undoChanges, params);
        if (!reply.ok) return failed("undo_changes", reply);
        return done(
          "undo_changes",
          `Undid ${params.which === "all" ? "everything" : "the last change"}`,
          onShow(reply.data.changes),
        );
      },
    ),
  ];
}

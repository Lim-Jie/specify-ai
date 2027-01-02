import type { RpcReply } from "@workspace/voice-protocol";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { PAGE_RPC, RequestTypeSchema } from "@workspace/voice-protocol";
import { z } from "zod";

import type { DeveloperAnswer, DeveloperRequest } from "../claude/developer.js";
import type { DraftGuard } from "./draft-guard.js";
import type { PageClient } from "./page-client.js";
import type { ToolUse } from "./tool-replies.js";
import { PAGE_SERVER_NAME } from "../claude/claude-options.js";
import { describePress } from "../claude/turn-notes.js";
import {
  createReadPageTool,
  createToolReplies,
  describeChanges,
  Ref,
  untrusted,
} from "./tool-replies.js";

type PageToolsInput = {
  page: Pick<PageClient, "request">;
  drafts: DraftGuard;
  askDeveloper: (request: DeveloperRequest) => Promise<DeveloperAnswer>;
  /** One line for the conversation log. */
  onToolUsed: (use: ToolUse) => void;
};

// A leading "//" or "/\" is another site to a browser.
const SITE_PATH = /^\/(?![/\\])/;

export function createPageTools({
  page,
  drafts,
  askDeveloper,
  onToolUsed,
}: PageToolsInput) {
  const replies = createToolReplies(onToolUsed);
  const { done, failed, refused } = replies;

  const opened = (
    name: string,
    reply: RpcReply<{ url: string; title: string }>,
  ) =>
    reply.ok
      ? done(
          name,
          `Opened ${reply.data.url}`,
          `You are now on this page. Earlier refs no longer work.\n${untrusted(`${reply.data.title}\n${reply.data.url}`)}`,
        )
      : failed(name, reply);

  /** The User may have pressed the button before Claude got to it. */
  const noDraft = (name: string, answer: string) =>
    refused(name, drafts.takePresses().map(describePress).join(" ") || answer);

  return [
    createReadPageTool(page, replies),
    tool(
      "scroll",
      "Scroll your view to an element, or in a direction. Give one of the two.",
      {
        ref: Ref.optional(),
        direction: z.enum(["up", "down", "top", "bottom"]).optional(),
      },
      async (params) => {
        const reply = await page.request(PAGE_RPC.scroll, params);
        if (!reply.ok) return failed("scroll", reply);
        return done(
          "scroll",
          `Scrolled ${params.ref ? `to ${params.ref}` : (params.direction ?? "")}`.trim(),
          reply.data.atBottom ? "Done. This is the bottom." : "Done.",
        );
      },
    ),
    tool(
      "open_link",
      "Follow a link of this site in your view. The user's page does not move.",
      { ref: Ref },
      async (params) =>
        opened("open_link", await page.request(PAGE_RPC.openLink, params)),
    ),
    tool(
      "go_to",
      'Open a path of this site in your view, such as "/about".',
      {
        path: z.string().regex(SITE_PATH, 'Give a path that starts with "/".'),
      },
      async (params) =>
        opened("go_to", await page.request(PAGE_RPC.goTo, params)),
    ),
    tool(
      "go_to_user",
      "Open the page the user is on in your view.",
      {},
      async () =>
        opened("go_to_user", await page.request(PAGE_RPC.goToUser, {})),
    ),
    tool(
      "highlight",
      "Outline an element so the user sees which one you mean.",
      { ref: Ref },
      async (params) => {
        const reply = await page.request(PAGE_RPC.highlight, params);
        if (!reply.ok) return failed("highlight", reply);
        const { label } = reply.data;
        return done(
          "highlight",
          `Highlighted ${label}`,
          `The user sees it outlined.\n${untrusted(label)}`,
        );
      },
    ),
    tool(
      "ask_developer",
      "Have the Developer show the user a change: colours, sizes, spacing, wording, moving or hiding something, or adding an icon, a button or a text. It is tried on your copy of the page you are on, which the user watches in the Spectator view. The Developer remembers what it did before in this conversation.",
      {
        task: z
          .string()
          .min(1)
          .max(2000)
          .describe(
            "What should be different, in full: the Developer has not heard the user. Say what they want and leave the exact values to the Developer.",
          ),
        ref: Ref.optional().describe("The element it is about."),
      },
      async ({ task, ref }) => {
        const answer = await askDeveloper({ task, ref });
        if (answer.kind === "failed") {
          return refused("ask_developer", answer.message);
        }
        const { changes, report } = answer;
        if (changes.length === 0) {
          return done(
            "ask_developer",
            `Nothing was changed: ${report}`,
            `Nothing is on show. Write the change up with draft_comment instead. What the Developer said:\n${untrusted(report)}`,
          );
        }
        drafts.outdated();
        return done(
          "ask_developer",
          report,
          `It is on show in the Spectator view, and only there. Now call draft_comment with everything that is on show, in words without color codes or sizes: the exact values go along by themselves, and may still change. What is on show, and what the Developer said:\n${untrusted(`${describeChanges(changes)}\n${report}`)}`,
        );
      },
    ),
    tool(
      "undo_changes",
      "Take back the last thing the Developer tried, or all of it. When nothing is left, a draft about it goes too.",
      PAGE_RPC.undoChanges.params.shape,
      async (params) => {
        const reply = await page.request(PAGE_RPC.undoChanges, params);
        if (!reply.ok) return failed("undo_changes", reply);
        const { changes } = reply.data;
        const line = `Undid ${params.which === "all" ? "everything" : "the last change"}`;
        if (changes.length === 0) {
          drafts.withdrawn();
          return done(
            "undo_changes",
            line,
            "Nothing is on show any more, and there is no draft about it.",
          );
        }
        drafts.outdated();
        return done(
          "undo_changes",
          line,
          `Draft it with what is still on show:\n${untrusted(describeChanges(changes))}`,
        );
      },
    ),
    tool(
      "draft_comment",
      "Ask the user on their screen whether to send this comment to the developers. They see the title, the start of the comment, and with changes on show a picture of them. Pressing it shows all of it, with the picture before and the exact values. This sends nothing. A new draft replaces the one shown.",
      {
        title: PAGE_RPC.draftComment.params.shape.title.describe(
          "A short name for the change, at most 8 words, such as 'Replace the menu links with an icon'.",
        ),
        comment: PAGE_RPC.draftComment.params.shape.comment.describe(
          "How it should be, clear enough for a developer to act on. Shown under the title, so don't repeat it.",
        ),
        // Optional on the page for an older agent, required of this one.
        current_state: PAGE_RPC.draftComment.params.shape.currentState
          .unwrap()
          .min(1)
          .describe(
            "How it is now, in one short sentence of plain fact, such as 'The menu shows three text links.' Only what you saw on the page or in its outline. If it isn't on the site yet, say what is there in its place, or that there is nothing. With changes on show, say how it was before them.",
          ),
        request_type: RequestTypeSchema,
        original_request:
          PAGE_RPC.draftComment.params.shape.originalRequest.describe(
            "What the user said, in their own words.",
          ),
        ref: Ref.optional().describe(
          "The element it is about. Leave out only for the whole page.",
        ),
        still_to_do: z
          .string()
          .max(500)
          .optional()
          .describe(
            "What else the user asked for that has no draft yet, in one sentence. You get it back when they press Send or Discard on this draft. Leave out when there is nothing else.",
          ),
      },
      async ({
        title,
        comment,
        current_state,
        request_type,
        original_request,
        ref,
        still_to_do,
      }) => {
        const reply = await page.request(PAGE_RPC.draftComment, {
          ...(ref !== undefined && { ref }),
          title,
          comment,
          currentState: current_state,
          requestType: request_type,
          originalRequest: original_request,
        });
        if (!reply.ok) return failed("draft_comment", reply);
        const { draftId, changes, isSpectating, hasScreenshot } = reply.data;
        const hasChanges = changes.length > 0;
        drafts.opened({
          id: draftId,
          title,
          comment,
          hasChanges,
          stillToDo: still_to_do,
        });
        return done(
          "draft_comment",
          `Drafted: ${title}\n${comment}`,
          nextStep({ hasChanges, isSpectating, hasScreenshot }),
        );
      },
    ),
    tool(
      "save_comment",
      "Send the draft on screen to the developers. Only after the user agreed to it.",
      {},
      async () => {
        const { draft } = drafts;
        if (!draft) {
          return noDraft("save_comment", "There is no draft to send.");
        }
        if (drafts.isOutdated) {
          return refused(
            "save_comment",
            "What is on show changed after this draft was made. Draft it again and ask whether to send it.",
          );
        }
        if (!drafts.canSave) {
          return refused(
            "save_comment",
            "The user has not answered since this draft was made. Ask whether to send it, and wait for the answer.",
          );
        }
        const reply = await page.request(PAGE_RPC.saveComment, {
          draftId: draft.id,
        });
        // Gone from the screen, it can no longer be sent from there.
        if (reply.ok || reply.code === "not_found") drafts.closed(draft.id);
        if (!reply.ok) return failed("save_comment", reply);
        return done(
          "save_comment",
          `Sent: ${draft.title}`,
          "Sent. Tell the user in a word or two. Your view shows the page as it really is again.",
        );
      },
    ),
    tool(
      "discard_comment",
      "Take the draft off the screen without sending it. What was on show with it is undone.",
      {},
      async () => {
        const { draft } = drafts;
        if (!draft) {
          return noDraft("discard_comment", "There is no draft to discard.");
        }
        const reply = await page.request(PAGE_RPC.discardComment, {
          draftId: draft.id,
        });
        if (reply.ok || reply.code === "not_found") drafts.closed(draft.id);
        if (!reply.ok) return failed("discard_comment", reply);
        return done("discard_comment", `Discarded: ${draft.title}`, "Done.");
      },
    ),
  ];
}

function nextStep(draft: {
  hasChanges: boolean;
  isSpectating: boolean;
  hasScreenshot: boolean;
}) {
  if (!draft.hasChanges) {
    return "The draft is on the user's screen. Nothing is sent yet. Say the title back in one short sentence, ask whether to send it, and stop there.";
  }
  const only = draft.hasScreenshot
    ? "so they only have the picture on the draft"
    : "so they can't see it yet";
  const seen = draft.isSpectating
    ? "Say in one short sentence what they see now"
    : `They are not in the Spectator view, ${only}. Say in one short sentence what you made and that AI view in the Menu shows it full screen`;
  const picture = draft.hasScreenshot
    ? "with a picture"
    : "without a picture, which could not be made. Tell them that in a few words: the comment goes without one";
  return `The draft is on the user's screen ${picture}. Nothing is sent yet. ${seen}, ask whether to change anything else or send it, and stop there.`;
}

/** The tools of one Claude, whatever each of them takes. */
export type Tools = NonNullable<
  Parameters<typeof createSdkMcpServer>[0]["tools"]
>;

export function createPageServer(tools: Tools) {
  return createSdkMcpServer({
    name: PAGE_SERVER_NAME,
    version: "1.0.0",
    tools,
    // Otherwise Claude would first have to look its tools up.
    alwaysLoad: true,
  });
}

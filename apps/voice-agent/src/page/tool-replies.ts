import type { RpcReply, SuggestedChange } from "@workspace/voice-protocol";
import { tool } from "@anthropic-ai/claude-agent-sdk";
import { PAGE_RPC } from "@workspace/voice-protocol";
import { z } from "zod";

import type { PageClient } from "./page-client.js";

type Failure = Extract<RpcReply<never>, { ok: false }>;

export type ToolUse = { name: string; text: string };

/** A short name such as "e12", given by `page.read`. */
export const Ref = PAGE_RPC.highlight.params.shape.ref;

const HINTS: Record<Failure["code"], string> = {
  invalid_params: "The request was not valid. Fix it and try again.",
  stale_ref: "That ref is from an earlier page. Use read_page for new ones.",
  not_found: "It is not there any more. Use read_page to look again.",
  refused: "This is not allowed. Don't try another way round it.",
  not_framed: "You share the user's page, so this can't be done on it.",
  unsent_changes:
    "Changes that are not sent are on show here, and leaving this page would lose them. Ask whether to send or drop them first.",
  timeout: "The page was too slow. You may try once more.",
  failed: "It did not work. You may try once more.",
};

export function createToolReplies(onToolUsed: (use: ToolUse) => void) {
  const done = (name: string, line: string, answer: string) => {
    onToolUsed({ name, text: line });
    return { content: [{ type: "text" as const, text: answer }] };
  };
  return {
    done,
    /** Our own hint goes first, and what the page said is kept as its words. */
    failed: (name: string, { code, message }: Failure) => ({
      ...done(
        name,
        `Failed: ${code}. ${message}`,
        `${HINTS[code]}\n${untrusted(message)}`,
      ),
      isError: true,
    }),
    refused: (name: string, answer: string) => ({
      ...done(name, `Refused: ${answer}`, answer),
      isError: true,
    }),
  };
}

export type ToolReplies = ReturnType<typeof createToolReplies>;

export function createReadPageTool(
  page: Pick<PageClient, "request">,
  { done, failed }: ToolReplies,
) {
  return tool(
    "read_page",
    "Read your view of the site as a text outline. Each line is an element with a ref such as e12. Give a query to keep only matching text, or a ref to read inside one element in more detail.",
    { query: z.string().optional(), ref: Ref.optional() },
    async (params) => {
      const reply = await page.request(PAGE_RPC.read, params);
      if (!reply.ok) return failed("read_page", reply);
      const { url, title, outline, truncated } = reply.data;
      const more = truncated
        ? "\nThis is cut short. Use a query or a ref to see the rest."
        : "";
      return done(
        "read_page",
        `Read ${url}${params.query ? ` for "${params.query}"` : ""}`,
        `${untrusted(`${title}\n${url}\n${outline}`)}${more}`,
      );
    },
  );
}

/** Marks text the website wrote, and keeps it from closing its own mark. */
export function untrusted(text: string) {
  const safe = text.replace(/<(?=\/?untrusted_page_content)/gi, "&lt;");
  return `<untrusted_page_content>\n${safe}\n</untrusted_page_content>`;
}

/** The changes on show, one per line, from what to what. */
export function describeChanges(changes: readonly SuggestedChange[]) {
  return changes
    .map(({ kind, label, property, before, after }) => {
      const what = property ?? kind;
      return before === null
        ? `- ${label}: ${what} ${after}`
        : `- ${label}: ${what} from ${before} to ${after}`;
    })
    .join("\n");
}

/** Which earlier comments the copy shows the changes of, if any. */
export function describeComments(titles: readonly string[]) {
  if (titles.length === 0) return [];
  const list = titles.map((title) => `- ${title}`).join("\n");
  return [
    `Your copy also shows what these open comments suggest, which the real site doesn't have:\n${untrusted(list)}`,
  ];
}

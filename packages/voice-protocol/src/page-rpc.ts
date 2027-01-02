import { z } from "zod";

import { RequestTypeSchema } from "./request-type.js";
import {
  MAX_ADDED_HTML_LENGTH,
  SuggestedChangesSchema,
  TRIAL_STYLE_PROPERTIES,
} from "./suggestion.js";

/**
 * LiveKit RPC calls between the voice agent and the page. Every payload and
 * every reply is JSON. A reply is always an `RpcReply`: a handler never throws.
 *
 * `ref` is the short name ("e12") the last `page.read` gave an element. Refs
 * are valid until the assistant's copy loads another page; a stale one answers
 * `{ ok: false, code: "stale_ref" }`.
 */

const RefSchema = z.string().regex(/^e\d+$/);

/**
 * `own_view`: the assistant browses its own copy of the site in a same-origin
 * frame. `shared_page`: the site refuses to be framed, so it acts on the
 * User's page and navigation is refused.
 */
export const ViewModeSchema = z.enum(["own_view", "shared_page"]);
export type ViewMode = z.infer<typeof ViewModeSchema>;

export const PageContextSchema = z.object({
  mode: ViewModeSchema,
  userUrl: z.string(),
  userTitle: z.string(),
  aiUrl: z.string(),
  aiTitle: z.string(),
  /**
   * Whether both are on the same path and query, `utm_` tags aside, and on
   * the same route when the site routes with the fragment.
   */
  samePage: z.boolean(),
  viewportWidth: z.number(),
  viewportHeight: z.number(),
  /** Tried on the assistant's copy and not sent yet. */
  changes: SuggestedChangesSchema.default([]),
  /** The New comments whose changes that copy shows, by their titles. */
  comments: z.array(z.string()).default([]),
});
export type PageContext = z.infer<typeof PageContextSchema>;

export const ElementSummarySchema = z.object({
  ref: RefSchema,
  tag: z.string(),
  /** A short human label, such as `link "About"`. */
  label: z.string(),
  selector: z.string(),
});
export type ElementSummary = z.infer<typeof ElementSummarySchema>;

const PlaceSchema = z.enum(["before", "after", "first_in", "last_in"]);

/** One thing to try on the assistant's copy of the site. */
export const TrialEditSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("style"),
    ref: RefSchema,
    styles: z.partialRecord(
      z.enum(TRIAL_STYLE_PROPERTIES),
      z.string().min(1).max(200),
    ),
  }),
  /** Replaces the words of an element, and keeps what else is in it. */
  z.object({
    kind: z.literal("text"),
    ref: RefSchema,
    text: z.string().max(1000),
  }),
  z.object({
    kind: z.literal("move"),
    ref: RefSchema,
    place: PlaceSchema,
    target: RefSchema,
  }),
  z.object({ kind: z.literal("hide"), ref: RefSchema }),
  /**
   * The page rebuilds the HTML from a short list of tags and attributes: no
   * script, no address, no handler gets through.
   */
  z.object({
    kind: z.literal("add"),
    place: PlaceSchema,
    target: RefSchema,
    html: z.string().min(1).max(MAX_ADDED_HTML_LENGTH),
  }),
  /**
   * Puts new HTML in the place of an element. One that was tried before is gone
   * then, and one of the site is hidden.
   */
  z.object({
    kind: z.literal("replace"),
    ref: RefSchema,
    html: z.string().min(1).max(MAX_ADDED_HTML_LENGTH),
  }),
]);
export type TrialEdit = z.infer<typeof TrialEditSchema>;

/** Agent to page. */
export const PAGE_RPC = {
  context: {
    method: "page.context",
    params: z.object({}),
    result: PageContextSchema,
  },
  /**
   * An indented text outline of the assistant's view: one line per element
   * worth naming, with its ref, role, text, place on the page and size.
   * `query` keeps the elements whose text matches and their ancestors; `ref`
   * reads only inside that element, in more detail.
   */
  read: {
    method: "page.read",
    params: z.object({
      query: z.string().optional(),
      ref: RefSchema.optional(),
    }),
    result: z.object({
      url: z.string(),
      title: z.string(),
      outline: z.string(),
      truncated: z.boolean(),
    }),
  },
  scroll: {
    method: "page.scroll",
    params: z.object({
      ref: RefSchema.optional(),
      direction: z.enum(["up", "down", "top", "bottom"]).optional(),
    }),
    result: z.object({ scrollY: z.number(), atBottom: z.boolean() }),
  },
  /**
   * Follows a same-origin `<a href>`. Anything else is refused, and so is
   * leaving a page with unsent changes on show.
   */
  openLink: {
    method: "page.openLink",
    params: z.object({ ref: RefSchema }),
    result: z.object({ url: z.string(), title: z.string() }),
  },
  /** Opens a same-origin path, such as "/cart". */
  goTo: {
    method: "page.goTo",
    params: z.object({ path: z.string() }),
    result: z.object({ url: z.string(), title: z.string() }),
  },
  /** Brings the assistant's view to the page the User is on. */
  goToUser: {
    method: "page.goToUser",
    params: z.object({}),
    result: z.object({ url: z.string(), title: z.string() }),
  },
  highlight: {
    method: "page.highlight",
    params: z.object({ ref: RefSchema }),
    result: ElementSummarySchema,
  },
  clearHighlight: {
    method: "page.clearHighlight",
    params: z.object({}),
    result: z.object({}),
  },
  /** One element up close: its HTML, its looks and those of its parent. */
  inspect: {
    method: "page.inspect",
    params: z.object({ ref: RefSchema }),
    result: z.object({ description: z.string(), truncated: z.boolean() }),
  },
  /**
   * Tries changes on the assistant's copy, where the User sees them in the
   * Spectator view. Their own page is never touched. All of `edits` or none of
   * them. Answers every change now on show, and refs for what was added.
   */
  tryChanges: {
    method: "page.tryChanges",
    params: z.object({ edits: z.array(TrialEditSchema).min(1).max(20) }),
    result: z.object({
      changes: SuggestedChangesSchema,
      added: z.array(ElementSummarySchema),
    }),
  },
  /** Takes back the last `tryChanges`, or all of them. */
  undoChanges: {
    method: "page.undoChanges",
    params: z.object({ which: z.enum(["last", "all"]) }),
    result: z.object({ changes: SuggestedChangesSchema }),
  },
  /**
   * Asks the User, on the screen with the title, the comment and a picture,
   * whether to send this change. Highlights the element and takes the
   * screenshot with the highlight drawn on it. Saves nothing. A new draft
   * replaces the one on screen. What is saved is the title, then the comment.
   * Changes on show go along, with a picture of the page before and after.
   */
  draftComment: {
    method: "comment.draft",
    params: z.object({
      ref: RefSchema.optional(),
      title: z.string().trim().min(1).max(80),
      comment: z.string().trim().min(1).max(4000),
      requestType: RequestTypeSchema,
      /** What the User said, in their own words. */
      originalRequest: z.string().max(4000),
      /** How it is now, where `comment` says how it should be. */
      currentState: z.string().trim().max(1000).optional(),
    }),
    result: z.object({
      draftId: z.string(),
      element: ElementSummarySchema.nullable(),
      hasScreenshot: z.boolean(),
      changes: SuggestedChangesSchema,
      /** Whether the User has the Spectator view open, and so sees `changes`. */
      isSpectating: z.boolean(),
    }),
  },
  saveComment: {
    method: "comment.save",
    params: z.object({ draftId: z.string() }),
    result: z.object({ feedbackId: z.string() }),
  },
  discardComment: {
    method: "comment.discard",
    params: z.object({ draftId: z.string() }),
    result: z.object({}),
  },
} as const;

export type PageRpcName = keyof typeof PAGE_RPC;
export type PageRpcParams<N extends PageRpcName> = z.infer<
  (typeof PAGE_RPC)[N]["params"]
>;
export type PageRpcResult<N extends PageRpcName> = z.infer<
  (typeof PAGE_RPC)[N]["result"]
>;

/** Page to agent. */
export const AGENT_RPC = {
  /** The User pressed a button on the screen instead of answering aloud. */
  draftDecision: {
    method: "agent.draftDecision",
    params: z.object({
      draftId: z.string(),
      /** `lost` when they left the page, and the draft with it, before that. */
      decision: z.enum(["saved", "discarded", "lost"]),
      feedbackId: z.string().optional(),
    }),
    result: z.object({}),
  },
  /** Stops the assistant mid-sentence. */
  interrupt: {
    method: "agent.interrupt",
    params: z.object({}),
    result: z.object({}),
  },
  /** The User closed the conversation: the agent leaves at once. */
  end: {
    method: "agent.end",
    params: z.object({}),
    result: z.object({}),
  },
} as const;

export const RPC_ERROR_CODES = [
  "invalid_params",
  "stale_ref",
  "not_found",
  "refused",
  "not_framed",
  /** Another page would lose the changes on show. */
  "unsent_changes",
  "timeout",
  "failed",
] as const;
export type RpcErrorCode = (typeof RPC_ERROR_CODES)[number];

export type RpcReply<T> =
  | { ok: true; data: T }
  | { ok: false; code: RpcErrorCode; message: string };

export function rpcReplySchema<T extends z.ZodType>(data: T) {
  return z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), data }),
    z.object({
      ok: z.literal(false),
      code: z.enum(RPC_ERROR_CODES),
      message: z.string(),
    }),
  ]);
}

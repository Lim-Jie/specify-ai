import { z } from "zod";

/** Room for a whole new section, such as a row of steps with their icons. */
export const MAX_ADDED_HTML_LENGTH = 8000;
/** The browser writes the same HTML longer than it was given. */
export const MAX_SUGGESTED_HTML_LENGTH = 32_000;

/**
 * On an empty tag in the HTML of an `add`: the element of the page with this
 * selector goes there, as it is.
 */
export const MOVED_FROM_ATTRIBUTE = "data-moved-from";

const SelectorSchema = z.string().max(1000);

/**
 * What the Developer tried on the assistant's copy of the site and the User
 * liked. A recommendation to the people who build the site, never an order.
 */
export const SuggestedChangeSchema = z.object({
  kind: z.enum(["style", "text", "move", "hide", "add"]),
  /**
   * A CSS selector of the element on the live page, or with `basedOn`, on the
   * page as that earlier suggestion would make it.
   */
  selector: SelectorSchema,
  /** A short human label, such as `link "About"`. */
  label: z.string().max(200),
  /** The CSS property of a `style` change, null for the others. */
  property: z.string().max(60).nullable(),
  /** Null for something that was not there. */
  before: z.string().max(MAX_SUGGESTED_HTML_LENGTH).nullable(),
  after: z.string().max(MAX_SUGGESTED_HTML_LENGTH),
  /** A `style` value as it was given, where `after` is what it comes to. */
  written: z.string().max(200).optional(),
  /** Where an `add` or a `move` puts the element. */
  place: z
    .object({
      /** An element that is neither new nor moved itself. */
      selector: SelectorSchema,
      side: z.enum(["after", "first_in"]),
    })
    .optional(),
  /** The Feedback whose suggestion put there what this one is about. */
  basedOn: z.string().max(60).optional(),
});
export type SuggestedChange = z.infer<typeof SuggestedChangeSchema>;

export const MAX_SUGGESTED_CHANGES = 40;

export const SuggestedChangesSchema = z
  .array(SuggestedChangeSchema)
  .max(MAX_SUGGESTED_CHANGES);

/** The looks the Developer may change. Nothing in here can load a file. */
export const TRIAL_STYLE_PROPERTIES = [
  "color",
  "background-color",
  "border-color",
  "border-width",
  "border-style",
  "border-radius",
  "box-shadow",
  "opacity",
  "fill",
  "stroke",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-transform",
  "text-decoration",
  "width",
  "height",
  "max-width",
  "min-height",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "gap",
  "display",
  "flex-direction",
  "flex-wrap",
  "justify-content",
  "align-items",
  "align-self",
  "order",
  "grid-template-columns",
] as const;
export type TrialStyleProperty = (typeof TRIAL_STYLE_PROPERTIES)[number];

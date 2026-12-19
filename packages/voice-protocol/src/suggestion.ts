import { z } from "zod";

/** Room for a whole new section, such as a row of steps with their icons. */
export const MAX_ADDED_HTML_LENGTH = 8000;

/**
 * What the Developer tried on the assistant's copy of the site and the User
 * liked. A recommendation to the people who build the site, never an order.
 */
export const SuggestedChangeSchema = z.object({
  kind: z.enum(["style", "text", "move", "hide", "add"]),
  /** A CSS selector of the element on the live page. */
  selector: z.string().max(1000),
  /** A short human label, such as `link "About"`. */
  label: z.string().max(200),
  /** The CSS property of a `style` change, null for the others. */
  property: z.string().max(60).nullable(),
  /** Null for something that was not there. */
  before: z.string().max(MAX_ADDED_HTML_LENGTH).nullable(),
  after: z.string().max(MAX_ADDED_HTML_LENGTH),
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

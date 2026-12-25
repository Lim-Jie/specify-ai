// What a site keeps private and what a User types: checked wherever page text
// is read for a comment or for the voice assistant.

/** Set by the site: nothing inside is ever read or captured. */
export const BLOCK_ATTRIBUTE = "data-specify-block";
/** Set by the site: the text inside is private. */
export const MASK_ATTRIBUTE = "data-specify-mask";
export const MASKED = "[masked]";

/** A rich text editor, whatever text it allows. */
const EDITOR = '[contenteditable]:not([contenteditable="false"])';

/**
 * What a User typed or picked is never read, whatever the field. A select of
 * its own, such as the one of Radix, shows the picked value as its text.
 */
export const FIELDS = `input, textarea, select, [role="combobox"], ${EDITOR}`;

const PRIVATE = `[${MASK_ATTRIBUTE}], [${BLOCK_ATTRIBUTE}]`;

export function isMasked(element: Element) {
  return element.closest(PRIVATE) !== null;
}

/**
 * Whether the names an element carries, such as its `aria-label`, may tell
 * what is private: in a masked part, or inside an editor, where a User wrote
 * the text of an image or picked the person a mention names.
 */
export function hasPrivateName(element: Element) {
  return isMasked(element) || Boolean(element.parentElement?.closest(EDITOR));
}

/** Whether the element is a field or sits in one, such as a paragraph of an editor. */
export function isInField(element: Element) {
  return element.closest(FIELDS) !== null;
}

/** Whether the raw text of an element holds something that must not leave the page. */
export function holdsPrivateText(element: Element) {
  const selector = `${PRIVATE}, ${FIELDS}`;
  return (
    element.closest(selector) !== null ||
    element.querySelector(selector) !== null
  );
}

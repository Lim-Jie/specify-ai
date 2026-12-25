// What a site keeps private and what a User types: checked wherever page text
// is read for a comment or for the voice assistant, and by a Recording.

/**
 * Set by the site: nothing inside is ever read or captured. The element is a
 * same-size placeholder in a Recording and absent from the Screenshot.
 */
export const BLOCK_ATTRIBUTE = "data-specify-block";
/** Set by the site: the text inside is private, and becomes `*` in a Recording. */
export const MASK_ATTRIBUTE = "data-specify-mask";
export const MASKED = "[masked]";

/** A rich text editor, whatever text it allows. */
const EDITOR = '[contenteditable]:not([contenteditable="false"])';

/** A select of its own, such as the one of Radix, which shows the picked value as its text. */
export const PICKERS = '[role="combobox"], [aria-haspopup="listbox"]';

/**
 * The fields that show what a User typed or picked as their text. The last one
 * holds a one-time code, which `input-otp` draws digit by digit beside its input.
 */
export const TEXT_FIELDS = `${PICKERS}, ${EDITOR}, [data-input-otp-container]`;

/** What a User typed or picked is never read, whatever the field. */
export const FIELDS = `input, textarea, select, ${TEXT_FIELDS}`;

const PRIVATE = `[${MASK_ATTRIBUTE}], [${BLOCK_ATTRIBUTE}]`;
const UNREAD = `${PRIVATE}, ${FIELDS}`;
/** A field shows no text that a name around it, such as that of its form, could repeat. */
const PRIVATE_PART = `:is(${PRIVATE}):not(input, textarea, select)`;

export function isMasked(element: Element) {
  return element.closest(PRIVATE) !== null;
}

/**
 * Whether the names an element carries, such as its `aria-label`, may tell
 * what is private: they often repeat the masked text inside, and in a field
 * they name what a User wrote or picked, such as the person of a mention.
 */
export function hasPrivateName(element: Element) {
  // An input in the box of a combobox is the field itself.
  const field = element.matches("input, textarea") ? EDITOR : FIELDS;
  return (
    isMasked(element) ||
    element.querySelector(PRIVATE_PART) !== null ||
    Boolean(element.parentElement?.closest(field))
  );
}

/** Whether the element is a field or sits in one, such as a paragraph of an editor. */
export function isInField(element: Element) {
  return element.closest(FIELDS) !== null;
}

/** Whether the raw text of an element holds something that must not leave the page. */
export function holdsPrivateText(element: Element) {
  return (
    element.closest(UNREAD) !== null ||
    Array.from(element.querySelectorAll(UNREAD)).some(
      (part) => part.textContent.trim() !== "",
    )
  );
}

/** The raw text of an element, with `standIn` for each part that is private. */
export function readPublicText(element: Element, standIn: string) {
  const text = element.textContent.trim();
  if (!text || !holdsPrivateText(element)) return text;
  if (element.closest(UNREAD)) return standIn;
  const read = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    if ((node as Element).matches(UNREAD)) {
      return node.textContent?.trim() ? standIn : "";
    }
    return Array.from(node.childNodes, read).join("");
  };
  return read(element).trim();
}

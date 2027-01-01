import type { ElementSummary } from "@workspace/voice-protocol";
import { cutText } from "@workspace/widget-core";

import { kindOf } from "./element-kind.js";
import type { ElementRefs } from "./element-refs.js";
import {
  readFieldName,
  readGroupName,
  readMediaName,
  readName,
  readText,
} from "./element-text.js";
import { generateSelectors } from "./selectors.js";

const LABEL_LENGTH = 60;

/** A short name for an element, such as `link "About"`. */
export function labelOf(element: Element) {
  const kind = kindOf(element);
  const read = {
    name: readName,
    field: readFieldName,
    media: readMediaName,
    landmark: readGroupName,
    group: readGroupName,
  };
  const text = kind ? read[kind.type](element) : readText(element);
  const short =
    text.length > LABEL_LENGTH ? `${cutText(text, LABEL_LENGTH - 1)}…` : text;
  const role = kind?.role ?? "text";
  return short ? `${role} "${short}"` : role;
}

export function summarize(element: Element, refs: ElementRefs): ElementSummary {
  return {
    ref: refs.refOf(element),
    tag: element.tagName.toLowerCase(),
    label: labelOf(element),
    selector: generateSelectors(element).best,
  };
}

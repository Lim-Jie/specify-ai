import { resolveElement } from "@workspace/widget-core";

import { isSamePage } from "../page-url.js";
import { generateSelectors } from "./selectors.js";

/** Where an element of the assistant's copy is in the User's own page. */
export type PageSpot = {
  url: string;
  selectors: ReturnType<typeof generateSelectors>;
};

export function spotOf(element: Element, url: string): PageSpot {
  return { url, selectors: generateSelectors(element) };
}

/** Null when the User is on another page, or theirs lacks the element. */
export function findInUserPage({ url, selectors }: PageSpot) {
  if (!isSamePage(url, window.location.href)) return null;
  return resolveElement(selectors.best, selectors.strategies);
}

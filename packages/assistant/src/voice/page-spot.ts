import { isSamePage, resolveElement } from "@workspace/widget-core";

import { generateSelectors } from "./selectors.js";

/** Where an element of the assistant's copy is in the User's own page. */
export type PageSpot = {
  url: string;
  selectors: ReturnType<typeof generateSelectors>;
};

/** A part of the assistant's copy that the User pressed. */
export type PressedPart = {
  spot: PageSpot;
  text: string;
  /** How far that copy was scrolled. */
  top: number;
};

export function spotOf(element: Element, url: string): PageSpot {
  return { url, selectors: generateSelectors(element) };
}

/** Null when the User is on another page, or theirs lacks the element. */
export function findInUserPage({ url, selectors }: PageSpot) {
  if (!isSamePage(url, window.location.href)) return null;
  return resolveElement(selectors.best, selectors.strategies);
}

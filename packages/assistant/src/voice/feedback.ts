import {
  captureElementContext,
  FasterFixesClient,
  getBrowserInfo,
} from "@fasterfixes/core";
import type {
  CreateFeedbackData,
  ElementSelectionGeometry,
} from "@fasterfixes/core";
import type { ElementSummary } from "@workspace/voice-protocol";

import type { Band } from "./capture.js";
import { holdsPrivateText, MASKED } from "./element-text.js";
import type { DraftContent } from "./drafts.js";
import { generateSelectors } from "./selectors.js";
import { selectionIn } from "./suggestion.js";
import type { Suggestion } from "./suggestion.js";

/** Everything about a comment but its words, read when it was drafted. */
export type CommentSubject = {
  data: Omit<CreateFeedbackData, "comment">;
  /** The element in the assistant's copy. */
  target: Element | null;
  element: ElementSummary | null;
  /** Where the element sits on the screenshot. */
  selection: ElementSelectionGeometry | null;
  /** Kept beside the comment: their own words, and how the page is now. */
  said: Pick<CreateFeedbackData, "currentState"> & { originalRequest: string };
  screenshot: Promise<Blob | null>;
  /** What was tried on the page, whose picture before it is the screenshot. */
  suggestion: Suggestion | null;
};

type Point = { x: number; y: number };

function anchoringKind(element: Element, view: Window) {
  for (
    let current: Element | null = element;
    current && current !== element.ownerDocument.documentElement;
    current = current.parentElement
  ) {
    const { position } = view.getComputedStyle(current);
    if (position === "fixed" || position === "sticky") return position;
  }
  return "normal";
}

/**
 * Where the pin of the comment goes, in the shape the Widget reads: just inside
 * the top right corner, off the text.
 */
function placePin(element: Element, view: Window) {
  const { left, top, width, height } = element.getBoundingClientRect();
  const point: Point = {
    x: left + width - Math.min(8, width / 2),
    y: top + Math.min(8, height / 2),
  };
  const targetKind = anchoringKind(element, view);
  const selection: ElementSelectionGeometry = {
    viewport: { width: view.innerWidth, height: view.innerHeight },
    element: { left, top, width, height },
    click: point,
  };
  return {
    point,
    selection,
    metadata: {
      ...(width > 0 &&
        height > 0 && {
          pinAnchor: {
            x: (point.x - left) / width,
            y: (point.y - top) / height,
          },
          pinPlacement: {
            mode: targetKind === "normal" ? "document" : "viewport",
            targetKind,
            documentPoint: {
              x: point.x + view.scrollX,
              y: point.y + view.scrollY,
            },
            viewportPoint: point,
          },
        }),
    },
  };
}

/**
 * The page and element fields of a comment, as the Widget would send them.
 * `band` is the part of the page on the screenshot when it is not the window.
 */
export function describeSubject(
  pageUrl: string,
  element: Element | null,
  band?: Band,
): Pick<CommentSubject, "data" | "selection"> {
  const data = { pageUrl, ...getBrowserInfo() };
  const view = element?.ownerDocument.defaultView;
  if (!element || !view) return { data, selection: null };
  const { best, strategies } = generateSelectors(element);
  const context = captureElementContext(element, strategies);
  const pin = placePin(element, view);
  const selection = band
    ? selectionIn(band, pin.selection, view.scrollY)
    : pin.selection;
  return {
    selection,
    data: {
      ...data,
      selector: best,
      clickX: pin.point.x,
      clickY: pin.point.y,
      metadata: {
        ...context,
        // The Widget reads text the site may have marked private.
        ...(holdsPrivateText(element) && {
          elementDescription: element.tagName.toLowerCase(),
          nearbyText: MASKED,
        }),
        ...pin.metadata,
        selection,
      },
    },
  };
}

type Sender = {
  projectId: string;
  apiOrigin: string;
  reviewerToken: string;
  conversationId: () => string;
};

/** Saves a comment through the Widget's own API and answers its Feedback id. */
export function createCommentSender({
  projectId,
  apiOrigin,
  reviewerToken,
  conversationId,
}: Sender) {
  const client = new FasterFixesClient({ apiKey: projectId, apiOrigin });
  return async (
    { data, said, screenshot, suggestion }: CommentSubject,
    { title, comment, requestType }: DraftContent,
  ) => {
    const payload = {
      ...data,
      // A Feedback is one text, named by its first line.
      comment: `${title}\n\n${comment}`,
      requestType,
      ...said,
      voiceConversationId: conversationId(),
      ...(suggestion && { suggestedChanges: suggestion.changes }),
    };
    const created = await client.createFeedback(
      payload,
      reviewerToken,
      (await screenshot) ?? undefined,
      (await suggestion?.after) ?? undefined,
    );
    return created.id;
  };
}

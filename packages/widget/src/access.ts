import {
  ApiError,
  isAccessRequested,
  readReviewerToken,
  redactPageUrl,
  storeReviewerToken,
  withoutAccessParam,
} from "@workspace/widget-core";
import type { SpecifyClient } from "@workspace/widget-core";

import { openAccessBox } from "./access-box.js";
import type { AccessBoxInput } from "./access-box.js";
import { whenBodyReady } from "./script-options.js";

type AccessInput = Pick<AccessBoxInput, "color" | "labels"> & {
  client: Pick<SpecifyClient, "getFeedback" | "openAccess">;
};

function clearAccessRequest() {
  window.history.replaceState(
    window.history.state,
    "",
    withoutAccessParam(window.location.href),
  );
}

/** False only when the dashboard says so, and not when it cannot be reached. */
async function isTokenAccepted(client: AccessInput["client"], token: string) {
  try {
    await client.getFeedback(token, redactPageUrl(window.location.href));
    return true;
  } catch (error) {
    return !(error instanceof ApiError && error.status === 403);
  }
}

/**
 * Finds the Reviewer token of this browser and hands it to `onReviewer`, at once
 * when nothing has to be asked. An address with `?specify` opens the box for a
 * PIN, unless the browser has a token that still works. Without either, nothing
 * happens. Returns what closes the box.
 */
export function openAccess(
  { client, color, labels }: AccessInput,
  onReviewer: (reviewerToken: string) => void,
): () => void {
  const token = readReviewerToken();
  if (!isAccessRequested(window.location.href)) {
    if (token) onReviewer(token);
    return () => undefined;
  }

  let cancelled = false;
  let closeBox: (() => void) | null = null;

  function start(reviewerToken: string) {
    clearAccessRequest();
    onReviewer(reviewerToken);
  }

  async function ask() {
    const [isAccepted] = await Promise.all([
      token !== null && isTokenAccepted(client, token),
      whenBodyReady(document),
    ]);
    if (cancelled) return;
    if (token !== null && isAccepted) {
      start(token);
      return;
    }
    closeBox = openAccessBox({
      color,
      labels,
      onPin: (pin) => client.openAccess(pin),
      onOpened(reviewerToken) {
        storeReviewerToken(reviewerToken);
        start(reviewerToken);
      },
      onDismiss: clearAccessRequest,
    });
  }
  void ask();

  return () => {
    cancelled = true;
    closeBox?.();
  };
}

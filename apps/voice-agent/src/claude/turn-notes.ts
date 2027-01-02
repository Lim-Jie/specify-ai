import { cutText } from "@workspace/widget-core";

import type { Press } from "../page/draft-guard.js";
import type { CutOff } from "../turn/replies.js";
import { asData } from "./claude-prompt.js";

/** Enough to find the place: Claude wrote the rest itself. */
const HEARD_LENGTH = 100;
const UNHEARD_LENGTH = 300;

const LETTER = /[\p{L}\p{N}]/u;

/** Nothing when the User missed no word of it. */
export function describeCutOff({ written, heard }: CutOff) {
  const unheard = restOf(written, heard);
  if (unheard === "") return [];
  const missed = `They did not hear: ${quoted(shorten(unheard, UNHEARD_LENGTH))}`;
  if (heard === "") {
    return [
      `Your last reply was cut off before the user heard any of it. ${missed}`,
    ];
  }
  const last =
    heard.length > HEARD_LENGTH
      ? // Never the second half of an emoji: a provider may refuse it.
        `…${heard.slice(-HEARD_LENGTH).replace(/^[\uDC00-\uDFFF]/, "")}`
      : heard;
  return [
    `Your last reply was cut off. The last the user heard was: ${quoted(last)} ${missed}`,
  ];
}

const OUTCOMES: Record<Press["decision"], (title: string) => string> = {
  saved: (title) =>
    `The user pressed Send on the draft ${title}. That comment is sent.`,
  discarded: (title) =>
    `The user pressed Discard on the draft ${title}. That draft is gone.`,
  lost: (title) =>
    `The user left the page before they answered the draft ${title}. That draft is gone and was not sent. If they still want it, draft it again.`,
};

export function describePress({ draft, decision }: Press) {
  const what = OUTCOMES[decision](quoted(draft.title));
  if (!draft.stillToDo) return what;
  return `${what} What you noted as still to do: ${quoted(draft.stillToDo)}`;
}

/** By letters only: what is spoken loses its line breaks and some marks. */
function restOf(written: string, heard: string) {
  let left = [...heard].filter((char) => LETTER.test(char)).length;
  let at = 0;
  for (const char of written) {
    if (LETTER.test(char)) {
      if (left === 0) break;
      left -= 1;
    }
    at += char.length;
  }
  return written.slice(at);
}

function shorten(text: string, length: number) {
  return text.length > length ? `${cutText(text, length)}…` : text;
}

function quoted(text: string) {
  return `"${asData(text).replaceAll('"', "'")}"`;
}

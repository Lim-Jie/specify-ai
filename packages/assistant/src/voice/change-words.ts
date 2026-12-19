import type { SuggestedChange } from "@workspace/voice-protocol";

/** One line of the popup: what is different, and from what to what. */
export type ChangeWords = {
  name: string;
  before: string | null;
  after: string;
};

const COLOUR = /^#[\da-f]{6,8}$/i;

export function isColour(value: string) {
  return COLOUR.test(value);
}

function quoted(text: string) {
  return `"${text}"`;
}

export function changeWords({
  kind,
  label,
  property,
  before,
  after,
}: SuggestedChange): ChangeWords {
  switch (kind) {
    case "style": {
      const words =
        property === "color"
          ? "text color"
          : (property ?? "style").replaceAll("-", " ");
      return {
        name: words.charAt(0).toUpperCase() + words.slice(1),
        before,
        after,
      };
    }
    case "text":
      return {
        name: "Text",
        before: before && quoted(before),
        after: quoted(after),
      };
    case "move":
      return { name: "Moved", before: null, after };
    case "hide":
      return { name: "Hidden", before: null, after: label };
    case "add":
      return { name: "Added", before: null, after: label };
  }
}

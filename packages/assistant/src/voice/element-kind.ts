// What an element is to somebody describing the page aloud.

import { FIELDS, hasPrivateName, PICKERS } from "@workspace/widget-core";

export type ElementKind = {
  role: string;
  /**
   * `name`: its whole text is its name, so the text inside needs no line.
   * `group`: holds other elements; dropped when it would hold only one.
   * `landmark`: a part of the page, always worth a line.
   * `media` and `field`: nothing inside to read.
   */
  type: "name" | "group" | "landmark" | "media" | "field";
};

const LANDMARK_TAGS: Partial<Record<string, string>> = {
  header: "header",
  nav: "nav",
  main: "main",
  footer: "footer",
  aside: "aside",
  form: "form",
  dialog: "dialog",
};

const LANDMARK_ROLES: Partial<Record<string, string>> = {
  banner: "header",
  navigation: "nav",
  main: "main",
  contentinfo: "footer",
  complementary: "aside",
  form: "form",
  search: "search",
  dialog: "dialog",
  alertdialog: "dialog",
};

const GROUP_TAGS: Partial<Record<string, string>> = {
  section: "section",
  article: "article",
  ul: "list",
  ol: "list",
  li: "item",
  table: "table",
  tr: "row",
  fieldset: "fieldset",
  figure: "figure",
};

const NAMED_ROLES = [
  "button",
  "link",
  "tab",
  "menuitem",
  "option",
  "checkbox",
  "radio",
  "switch",
  "heading",
];

const MEDIA_TAGS: Partial<Record<string, string>> = {
  img: "image",
  video: "video",
  audio: "audio",
  canvas: "canvas",
  iframe: "frame",
  svg: "icon",
};

const BUTTON_INPUTS = ["submit", "button", "reset", "image"];

function inputKind(element: Element): ElementKind {
  const type = element.getAttribute("type")?.toLowerCase() ?? "text";
  if (BUTTON_INPUTS.includes(type)) return { role: "button", type: "media" };
  return { role: "input", type: "field" };
}

// Cards of a grid are often plain boxes that only share a class name.
function isRepeatedBox(element: Element) {
  const { className } = element;
  if (typeof className !== "string" || className === "") return false;
  return [element.previousElementSibling, element.nextElementSibling].some(
    (sibling) =>
      sibling?.tagName === element.tagName && sibling.className === className,
  );
}

/** Whether a field is only the box around its input, as that of a combobox may be. */
function isBoxOfInput(element: Element) {
  const input = element.matches(FIELDS) ? element.querySelector("input") : null;
  // One in an editor is part of what the User wrote.
  return input !== null && !hasPrivateName(input);
}

/** Null for an element that only lays out others. */
export function kindOf(element: Element): ElementKind | null {
  const tag = element.tagName.toLowerCase();
  const role = element.getAttribute("role")?.toLowerCase() ?? "";

  if (tag === "input") return inputKind(element);
  if (tag === "textarea") return { role: "input", type: "field" };
  if (isBoxOfInput(element)) return null;
  if (tag === "select" || element.matches(PICKERS)) {
    return { role: "select", type: "field" };
  }
  // An editor, with whatever it allows.
  if (element.matches(FIELDS)) return { role: "input", type: "field" };

  if (NAMED_ROLES.includes(role)) return { role, type: "name" };
  if (tag === "a" && element.hasAttribute("href")) {
    return { role: "link", type: "name" };
  }
  if (tag === "button" || tag === "summary") {
    return { role: "button", type: "name" };
  }
  if (/^h[1-6]$/.test(tag)) {
    return { role: `heading ${tag.slice(1)}`, type: "name" };
  }

  const media = role === "img" ? "image" : MEDIA_TAGS[tag];
  if (media) return { role: media, type: "media" };

  const landmark = LANDMARK_ROLES[role] ?? LANDMARK_TAGS[tag];
  if (landmark) return { role: landmark, type: "landmark" };
  const group = GROUP_TAGS[tag];
  if (group) return { role: group, type: "group" };
  if (tag === "div" && isRepeatedBox(element)) {
    return { role: "group", type: "group" };
  }
  return null;
}

import type { SelectorStrategies } from "@workspace/widget-core";

// `generateSelectors` of `@workspace/widget-core` tests a selector against the global
// document, which is the User's page and not the assistant's copy. This is the
// same list of strategies, in the same order, for the element's own document.

function isGeneratedClass(name: string) {
  return (
    name.startsWith("_") ||
    /[_-][a-z0-9]{5,}$/i.test(name) ||
    name.startsWith("[") ||
    name.includes(":[")
  );
}

function isUnique(page: Document, selector: string) {
  try {
    return page.querySelectorAll(selector).length === 1;
  } catch {
    return false;
  }
}

function nthOfTypePath(element: Element) {
  const root = element.ownerDocument.documentElement;
  const parts: string[] = [];
  for (
    let current: Element | null = element;
    current && current !== root;
    current = current.parentElement
  ) {
    const { id, tagName, parentElement } = current;
    if (id && !id.includes(":")) {
      parts.unshift(`#${CSS.escape(id)}`);
      break;
    }
    const twins = [...(parentElement?.children ?? [])].filter(
      (child) => child.tagName === tagName,
    );
    const nth =
      twins.length > 1 ? `:nth-of-type(${twins.indexOf(current) + 1})` : "";
    parts.unshift(`${tagName.toLowerCase()}${nth}`);
  }
  return parts.join(" > ");
}

export function generateSelectors(element: Element): {
  best: string;
  strategies: SelectorStrategies;
} {
  const tag = element.tagName.toLowerCase();
  const attribute = (name: string) => {
    const value = element.getAttribute(name);
    return value ? `[${name}="${CSS.escape(value)}"]` : null;
  };
  const ifUnique = (selector: string | null) =>
    selector && isUnique(element.ownerDocument, selector)
      ? selector
      : undefined;
  const isField = /^(input|textarea|select)$/.test(tag);
  const name = isField ? attribute("name") : null;
  const placeholder = isField ? attribute("placeholder") : null;
  const ariaLabel = attribute("aria-label");
  const classes = [...element.classList]
    .filter((className) => !isGeneratedClass(className))
    .map((className) => `.${CSS.escape(className)}`)
    .join("");

  const nthOfType = nthOfTypePath(element);
  const strategies: SelectorStrategies = {
    dataTestId: ifUnique(attribute("data-testid")),
    id: ifUnique(
      element.id && !element.id.includes(":")
        ? `#${CSS.escape(element.id)}`
        : null,
    ),
    name: ifUnique(name && `${tag}${name}${attribute("type") ?? ""}`),
    placeholder: ifUnique(placeholder && `${tag}${placeholder}`),
    ariaLabel: ifUnique(ariaLabel && `${tag}${ariaLabel}`),
    stableClasses: ifUnique(classes ? `${tag}${classes}` : null),
    nthOfType,
  };
  return {
    best:
      strategies.dataTestId ??
      strategies.id ??
      strategies.name ??
      strategies.placeholder ??
      strategies.ariaLabel ??
      strategies.stableClasses ??
      nthOfType,
    strategies,
  };
}

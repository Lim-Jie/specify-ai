// What the assistant may follow. It only ever moves between pages, so anything
// that could change data, leave the site or open another window is refused.

export type LinkCheck =
  | { allowed: true; url: URL }
  | { allowed: false; message: string };

const CHANGING_WORDS = [
  "logout",
  "log-out",
  "logoff",
  "log-off",
  "signout",
  "sign-out",
  "delete",
  "destroy",
  "remove",
  "unsubscribe",
  "deactivate",
  "disconnect",
  "revoke",
  "cancel",
  "add-to-cart",
];

// Frameworks that turn a plain link into a request of another method.
const METHOD_ATTRIBUTES = [
  "data-method",
  "data-turbo-method",
  "hx-post",
  "hx-put",
  "hx-patch",
  "hx-delete",
];

// Hosted carts change on a plain GET, such as Shopify's `/cart/change`.
const CHANGING_PATH = /\/cart\/(add|change|clear|update)\b/;

function refuse(message: string): LinkCheck {
  return { allowed: false, message };
}

/**
 * Whether a path segment or query part names an action, as in `/logout` or
 * `/remove-item`, and not a subject, as in `/blog/how-to-remove-stains`.
 */
function namesChange(part: string) {
  const name = part.toLowerCase().replace(/[_.\s]+/g, "-");
  return CHANGING_WORDS.some(
    (word) =>
      name === word || name.startsWith(`${word}-`) || name.endsWith(`-${word}`),
  );
}

/** Checks an address the assistant wants its own view to open. */
export function checkUrl(address: string, currentUrl: string): LinkCheck {
  let url: URL;
  try {
    url = new URL(address, currentUrl);
  } catch {
    return refuse("This is not a valid address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return refuse(`This opens ${url.protocol} and not a page of the site.`);
  }
  if (url.origin !== new URL(currentUrl).origin) {
    return refuse(`This leads to another site, ${url.host}.`);
  }
  const path = decodeURIComponentSafely(url.pathname);
  const parts = [
    ...path.split("/"),
    ...[...url.searchParams].flatMap(([name, value]) => [name, value]),
  ];
  if (CHANGING_PATH.test(path.toLowerCase()) || parts.some(namesChange)) {
    return refuse("This address looks like it changes something on the site.");
  }
  if (/^\/api(\/|$)/.test(path)) {
    return refuse("This is an API address and not a page.");
  }
  return { allowed: true, url };
}

function decodeURIComponentSafely(path: string) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** Whether a link is a button in all but name: only the site's code acts on it. */
export function isButtonLink(link: Element) {
  return /^\s*(#\s*$|javascript:)/i.test(link.getAttribute("href") ?? "");
}

/** Checks a link the assistant wants to follow, or that the User presses. */
export function checkLink(element: Element, currentUrl: string): LinkCheck {
  const link = element.closest("a");
  const href = link?.getAttribute("href");
  if (!link || href === null || href === undefined) {
    return refuse("This is not a link. Only links can be followed.");
  }
  const target = link.getAttribute("target");
  if (target && target !== "_self") {
    return refuse("This link opens another window.");
  }
  if (link.hasAttribute("download")) {
    return refuse("This link downloads a file.");
  }
  if (METHOD_ATTRIBUTES.some((name) => link.hasAttribute(name))) {
    return refuse("This link changes something on the site.");
  }
  if (/^\s*(#|$)/.test(href) && href.trim().length <= 1) {
    return refuse("This link does not lead to a page.");
  }
  return checkUrl(href, currentUrl);
}

/**
 * The address the assistant's view starts on. The User's own address may have
 * done something when they opened it, such as `?add-to-cart=12`, and loading it
 * a second time would do it again.
 */
export function startAddress(userUrl: string) {
  const { origin, pathname } = new URL(userUrl);
  const safe = [userUrl, `${origin}${pathname}`].find(
    (address) => checkUrl(address, userUrl).allowed,
  );
  return safe ?? `${origin}/`;
}

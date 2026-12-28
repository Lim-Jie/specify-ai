import { FIELDS } from "@workspace/widget-core";

import { checkLink, checkUrl, isButtonLink } from "./link-guard.js";

const LINK_REFUSED = "This link does not open here.";
const FORM_REFUSED = "This form cannot be sent here.";

const PRESSED = [
  "a[href], button, summary, label, [onclick]",
  ...["button", "link", "tab", "option", "checkbox", "radio", "switch"].map(
    (role) => `[role="${role}"]`,
  ),
  '[role^="menuitem"]',
  FIELDS,
].join(", ");

/** Inputs that Enter does not send a form from. */
const NOT_TYPED_IN =
  /^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/;

type Submitter = HTMLButtonElement | HTMLInputElement;

/** The part of the page that a press on `element` is meant for, if any. */
export function pressedPart(element: Element) {
  const part = element.closest(PRESSED);
  if (part) return part;
  const look = element.ownerDocument.defaultView?.getComputedStyle(element);
  return look?.cursor === "pointer" ? element : null;
}

// By name and not by class: they belong to the window of the frame.
const isElement = (one: EventTarget): one is Element => "localName" in one;

/** What was pressed and all around it, within the site's own shadow roots too. */
const pathOf = (event: Event) => event.composedPath().filter(isElement);

const isLink = (element: Element) =>
  /^(a|area)$/.test(element.localName) &&
  (element.hasAttribute("href") || element.hasAttribute("xlink:href"));

const isSubmitter = (element: Element): element is Submitter =>
  /^(button|input)$/.test(element.localName) &&
  /^(submit|image)$/.test((element as Submitter).type);

/** The form that Enter in this field sends without the help of a button. */
function formOfField(field: Element | undefined) {
  if (field?.localName !== "input") return null;
  const { form, type } = field as HTMLInputElement;
  if (!form || NOT_TYPED_IN.test(type)) return null;
  const parts = [...form.elements];
  const typedIn = parts.filter(
    (part) =>
      part.localName === "input" &&
      !NOT_TYPED_IN.test((part as HTMLInputElement).type),
  );
  return typedIn.length === 1 && !parts.some(isSubmitter) ? form : null;
}

type UserPressInput = {
  page: Document;
  /** Answers whether the page may take the press, or stays as it is. */
  onPress: (element: Element) => boolean;
  /** The User scrolls, types or presses. */
  onUse: (event: Event) => void;
  /** A press did nothing, for this reason. */
  onRefuse: (reason: string) => void;
};

/**
 * Follows what the User does on a page of the copy, which works as it does
 * anywhere. Only what would leave the copy is stopped: the frame's sandbox
 * does not see a link that is opened in a new window with a key held down.
 *
 * The sandbox sends no form, which could sign the User out or lead to another
 * site. Chromium does not even tell the page then, so that is done here: most
 * sites send their forms with their own code. A press by the site or by the
 * assistant counts for none of this.
 */
export function followUser({ page, onPress, onUse, onRefuse }: UserPressInput) {
  const view = page.defaultView;
  if (!view) return { pressAgain: () => undefined };
  /** While the page answers something the User does. */
  let isUsers = false;
  let isAgain = false;
  let submitted: Event | null = null;

  function stop(event: Event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  /** Runs `after` once the page and the browser are done with the event. */
  function answer(after: () => void) {
    isUsers = true;
    submitted = null;
    setTimeout(() => {
      // Enter in a field is two events: the key, and a click on the button.
      isUsers = true;
      after();
      isUsers = false;
    });
  }

  function tellForm(form: HTMLFormElement, submitter: HTMLElement | null) {
    if (!form.isConnected) return;
    const isUnchecked =
      form.noValidate || submitter?.hasAttribute("formnovalidate");
    if (!isUnchecked && !form.reportValidity()) return;
    const options = { bubbles: true, cancelable: true, submitter };
    form.dispatchEvent(new SubmitEvent("submit", options));
  }

  /** What the browser does with a form that the page did not send itself. */
  function sendForm(form: HTMLFormElement, submitter: HTMLElement | null) {
    const read = (name: string) =>
      submitter?.getAttribute(`form${name}`) ?? form.getAttribute(name) ?? "";
    const method = read("method").toLowerCase();
    if (method === "dialog") {
      form.closest("dialog")?.close(submitter?.getAttribute("value") ?? "");
      return;
    }
    const target = read("target");
    if (method !== "post" && (!target || target === "_self")) {
      const url = new URL(read("action"), page.baseURI);
      const data = [...new FormData(form, submitter)];
      url.search = `${new URLSearchParams(
        data.map(([name, value]) => [
          name,
          typeof value === "string" ? value : value.name,
        ]),
      )}`;
      if (checkUrl(url.toString(), page.URL).allowed) {
        page.location.assign(url);
        return;
      }
    }
    onRefuse(FORM_REFUSED);
  }

  function onClick(event: MouseEvent) {
    if (!event.isTrusted && !isAgain) return;
    const path = pathOf(event);
    const [element] = path;
    if (!element) return;
    const link = path.find(isLink);
    const leads = link && !isButtonLink(link);
    if (leads && !checkLink(link, page.URL).allowed) {
      stop(event);
      onRefuse(LINK_REFUSED);
      return;
    }
    if (!onPress(element)) {
      stop(event);
      return;
    }
    if (
      link &&
      (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    ) {
      stop(event);
      (link as HTMLElement).click();
      return;
    }
    const button = path.find(isSubmitter);
    answer(() => {
      if (!button?.form || button.disabled || submitted) return;
      if (!event.defaultPrevented) tellForm(button.form, button);
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    onUse(event);
    if (!event.isTrusted || event.key !== "Enter" || event.isComposing) return;
    const [field] = pathOf(event);
    const form = formOfField(field);
    if (form && field && !onPress(field)) {
      stop(event);
      return;
    }
    answer(() => {
      if (form && !submitted && !event.defaultPrevented) tellForm(form, null);
    });
  }

  const capture = { capture: true };
  view.addEventListener("click", onClick, capture);
  view.addEventListener("keydown", onKeyDown, capture);
  // The middle button, which opens a link in a new tab.
  view.addEventListener(
    "auxclick",
    (event) => {
      if (event.button === 1 && pathOf(event).some(isLink)) stop(event);
    },
    capture,
  );
  view.addEventListener(
    "submit",
    (event) => {
      submitted = event;
      if (!isUsers) return;
      const form = event.target as HTMLFormElement;
      setTimeout(() => {
        if (!event.defaultPrevented) sendForm(form, event.submitter);
      });
    },
    capture,
  );
  for (const type of ["pointerdown", "wheel", "touchmove"]) {
    view.addEventListener(type, onUse, { capture: true, passive: true });
  }
  const { prototype } = view.HTMLFormElement;
  const { requestSubmit } = prototype;
  // Set and not assigned: a site may have frozen it.
  Reflect.set(
    prototype,
    "requestSubmit",
    function (this: HTMLFormElement, submitter: HTMLElement | null = null) {
      if (isUsers) tellForm(this, submitter);
      else requestSubmit.call(this, submitter);
    },
  );

  return {
    /** Does what the User has pressed on another copy of the page. */
    pressAgain(element: Element) {
      const { left, top, width, height } = element.getBoundingClientRect();
      const at = { clientX: left + width / 2, clientY: top + height / 2 };
      const kind = { pointerType: "mouse", isPrimary: true };
      const options = { bubbles: true, cancelable: true, composed: true };
      const send = (type: string) =>
        element.dispatchEvent(
          new PointerEvent(type, { ...options, ...kind, ...at }),
        );
      isAgain = true;
      // Many a menu opens before the click.
      ["pointerdown", "mousedown"].forEach(send);
      (element as HTMLElement).focus({ preventScroll: true });
      ["pointerup", "mouseup"].forEach(send);
      (element as HTMLElement).click();
      isAgain = false;
    },
  };
}

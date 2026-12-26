import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pick, showPage } from "./test-page.js";
import { followUser, pressedPart } from "./user-press.js";

const onPress = vi.fn(() => true);
const onRefuse = vi.fn();
let user: ReturnType<typeof followUser>;

/** Runs the page's own code on what reaches it, and keeps the browser still. */
function hear(type: string) {
  const heard = vi.fn((event: Event) => event.preventDefault());
  document.body.addEventListener(type, heard);
  return heard;
}

function press(selector: string) {
  user.pressAgain(pick(selector));
  vi.runAllTimers();
}

beforeEach(() => {
  vi.useFakeTimers();
  user = followUser({ page: document, onPress, onRefuse, onUse: vi.fn() });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
  document.body.replaceWith(document.createElement("body"));
});

describe("a press by the User", () => {
  it.each([
    "<button>Open</button>",
    '<a href="#">Open</a>',
    '<a href="javascript:void(0)">Open</a>',
    '<a href="/about">About</a>',
  ])("reaches %s", (html) => {
    showPage(html);
    const clicked = hear("click");
    press("a, button");
    expect(clicked).toHaveBeenCalledOnce();
    expect(onPress).toHaveBeenCalledWith(pick("a, button"));
  });

  it.each([
    '<a href="/logout">Sign out</a>',
    '<a href="https://other.test/">Other site</a>',
    '<a href="/about" target="_blank">New window</a>',
    '<a href="/list.pdf" download>File</a>',
    '<a href="mailto:a@b.co">Email</a>',
  ])("is stopped at %s", (html) => {
    showPage(html);
    const clicked = hear("click");
    press("a");
    expect(clicked).not.toHaveBeenCalled();
    expect(onRefuse).toHaveBeenCalledWith("This link does not open here.");
  });

  it("does not reach a page that has to stay as it is", () => {
    showPage("<button>Open</button>");
    const clicked = hear("click");
    onPress.mockReturnValueOnce(false);
    press("button");
    expect(clicked).not.toHaveBeenCalled();
  });

  it("opens a menu that listens before the click", () => {
    showPage("<button>Menu</button>");
    const pointed = hear("pointerdown");
    press("button");
    expect(pointed).toHaveBeenCalledOnce();
  });
});

describe("a form", () => {
  const FORM = `
    <form action="/logout" method="post">
      <input name="name" /><button value="1">Send</button>
    </form>`;

  it("is handed to the page, with the button that sends it", () => {
    showPage(FORM);
    const sent = hear("submit");
    press("button");
    expect(sent).toHaveBeenCalledOnce();
    expect(sent.mock.calls[0]?.[0]).toMatchObject({
      submitter: pick("button"),
    });
    expect(onRefuse).not.toHaveBeenCalled();
  });

  it("goes nowhere when the page leaves it to the browser", () => {
    showPage(FORM);
    press("button");
    expect(onRefuse).toHaveBeenCalledWith("This form cannot be sent here.");
  });

  it("closes the dialog it is in", () => {
    showPage(
      '<dialog open><form method="dialog"><button value="yes">Yes</button></form></dialog>',
    );
    const close = vi.fn();
    Object.assign(pick("dialog"), { close });
    press("button");
    expect(close).toHaveBeenCalledWith("yes");
    expect(onRefuse).not.toHaveBeenCalled();
  });
});

describe("a press by the assistant or the site", () => {
  it("is none of the User's", () => {
    showPage('<form method="post"><button>Send</button></form>');
    const native = vi
      .spyOn(HTMLFormElement.prototype, "requestSubmit")
      .mockReturnValue();
    user = followUser({ page: document, onPress, onRefuse, onUse: vi.fn() });
    const form = pick("form") as HTMLFormElement;
    const sent = hear("submit");
    const button = pick("button") as HTMLButtonElement;
    button.type = "button";
    button.addEventListener("click", () => form.requestSubmit());
    button.click();
    vi.runAllTimers();
    expect(onPress).not.toHaveBeenCalled();
    // Left to the browser, whose sandbox lets no form out.
    expect(native).toHaveBeenCalledOnce();
    expect(sent).not.toHaveBeenCalled();
  });
});

describe("pressedPart", () => {
  it.each([
    ["<button><b>Open</b></button>", "b", "button"],
    ['<a href="/about"><b>About</b></a>', "b", "a"],
    ['<div role="menuitem"><b>Copy</b></div>', "b", "div"],
    ['<div style="cursor: pointer"><b>Row</b></div>', "div", "div"],
    ["<label>Agree</label>", "label", "label"],
  ])("finds in %s what %s is part of", (html, at, part) => {
    showPage(html);
    expect(pressedPart(pick(at))).toBe(pick(part));
  });

  it("finds nothing in plain text", () => {
    showPage("<p>Bowls</p>");
    expect(pressedPart(pick("p"))).toBeNull();
  });
});

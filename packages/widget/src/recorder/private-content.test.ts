// @vitest-environment jsdom
import { record } from "@rrweb/record";
import type { eventWithTime } from "@rrweb/types";
import { afterEach, describe, expect, it, vi } from "vitest";

import { hideKnownSecrets } from "./page-secrets.js";
import {
  BLOCK_SELECTOR,
  MASK_TEXT_SELECTOR,
  maskPrivateContent,
} from "./private-content.js";

// Driven through the real recorder: what it writes is what has to be private.

let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  stop = undefined;
  document.body.innerHTML = "";
});

const FULL_SNAPSHOT = 2;
const QUIET_ROUNDS = 5;

/**
 * Waits until the recorder is done. It reads what is inside a frame one timer
 * later, and a frame in there one more. Timers of one length run in the order
 * they were set, so counting them holds on a slow machine, where a time does not.
 */
async function settle(events: readonly eventWithTime[]) {
  let quietRounds = 0;
  while (quietRounds < QUIET_ROUNDS) {
    const seen = events.length;
    await new Promise((resolve) => setTimeout(resolve, 0));
    quietRounds = events.length === seen ? quietRounds + 1 : 0;
  }
}

/**
 * What a Recording of the page holds, as JSON, from its start to after `act`.
 * `shadowHtml` goes in a shadow root of the page's `x-card`. Fails when the
 * recorder did not get that far, so what is missing was left out on purpose.
 */
async function recordPage(
  html: string,
  act?: () => void,
  shadowHtml?: string,
  whileMasked = (mask: () => void) => mask(),
) {
  document.body.innerHTML = html;
  if (shadowHtml !== undefined) {
    find("x-card").attachShadow({ mode: "open" }).innerHTML = shadowHtml;
  }
  const events: eventWithTime[] = [];
  stop = record({
    emit: (event) => {
      whileMasked(() => {
        maskPrivateContent(event, (id) => record.mirror.getNode(id));
      });
      events.push(event);
    },
    maskAllInputs: true,
    maskTextSelector: MASK_TEXT_SELECTOR,
    blockSelector: BLOCK_SELECTOR,
  });
  await settle(events);
  expect(events.map(({ type }) => type)).toContain(FULL_SNAPSHOT);
  const before = events.length;
  act?.();
  document.body.append(document.createElement("hr"));
  await settle(events);
  const after = JSON.stringify(events.slice(before));
  expect(after).toContain('"tagName":"hr"');
  // As they leave the page.
  return { all: JSON.stringify(hideKnownSecrets(events)), after };
}

function find(selector: string) {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
}

function shadowOf(selector: string) {
  const { shadowRoot } = find(selector);
  if (!shadowRoot) throw new Error(`${selector} has no shadow root`);
  return shadowRoot;
}

function italic(text: string) {
  const element = document.createElement("i");
  element.title = text;
  element.textContent = text;
  return element;
}

const WORDY = [
  'aria-label="Secret"',
  'aria-description="Secret"',
  'aria-valuetext="Secret"',
  'title="Secret"',
  'alt="Secret"',
  'placeholder="Secret"',
  'label="Secret"',
  'value="Secret"',
  'content="Secret"',
  'datetime="Secret"',
  'name="Secret"',
  'srcdoc="Secret"',
  'data-name="Secret"',
  'data-tooltip="Secret"',
  'patient="Secret"',
];

describe("a masked element's attributes", () => {
  it.each(WORDY)("leaves %s out of the first snapshot", async (attribute) => {
    const { all } = await recordPage(
      `<section data-specify-mask><p ${attribute}>Hi</p></section>`,
    );
    expect(all).toContain('"tagName":"p"');
    expect(all).not.toContain("Secret");
  });

  it("covers the element that carries the mask itself", async () => {
    const { all } = await recordPage(
      '<section data-specify-mask aria-label="Secret"></section>',
    );
    expect(all).not.toContain("Secret");
  });

  it("covers an element added later, and what is inside it", async () => {
    const { after } = await recordPage(
      "<section data-specify-mask></section>",
      () => {
        find("section").innerHTML =
          '<div title="Secret"><img alt="Secret two" /></div>';
      },
    );
    expect(after).toContain('"tagName":"img"');
    expect(after).not.toContain("Secret");
  });

  it("covers an attribute changed later", async () => {
    const { after } = await recordPage(
      "<section data-specify-mask><p>Hi</p></section>",
      () => {
        find("p").setAttribute("aria-label", "Secret");
      },
    );
    expect(after).toContain("aria-label");
    expect(after).not.toContain("Secret");
  });

  it("covers the address of a link, of an area and of a form", async () => {
    const { all } = await recordPage(
      '<section data-specify-mask><a href="mailto:secret@example.com">Hi</a><map><area href="mailto:secret@example.com" /></map><form action="/secret"></form></section>',
    );
    expect(all).not.toContain("secret");
  });

  it("covers the label of a button made of an input, and its value event", async () => {
    const { all } = await recordPage(
      '<section data-specify-mask><input type="submit" value="Pay Secret" /><input type="radio" value="Secret" /></section>',
      () => {
        (find('input[type="radio"]') as HTMLInputElement).click();
      },
    );
    expect(all).toContain('"isChecked":true');
    expect(all).not.toContain("Secret");
  });

  it("covers the words of a chart", async () => {
    const { all } = await recordPage(
      '<section data-specify-mask><svg viewBox="0 0 10 10"><a href="/secret"><path d="M0 0L5 5" fill="red" aria-label="Secret" data-name="Secret" /></a></svg></section>',
    );
    expect(all).not.toMatch(/secret/i);
    expect(all).toContain('"viewBox":"0 0 10 10"');
    expect(all).toContain('"d":"M0 0L5 5"');
    expect(all).toContain('"fill":"red"');
  });

  it("covers a word handed to the style sheet, set at first or later", async () => {
    const { all } = await recordPage(
      `<section data-specify-mask><p style="--label: 'Secret'; color: red">Hi</p></section>`,
      () => {
        const { style } = find("p") as HTMLElement;
        style.setProperty("--label", '"Secret two"');
        style.setProperty("margin", "4px");
      },
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain("color: red");
  });

  it.each([
    `--label: "Ann \\"Secret\\" Tan"`,
    `--label: "One" "Secret"`,
    `--label: var(--other, "Secret")`,
    `--label: "Broken \\\n Secret"`,
  ])("covers %s, and keeps the style after it", async (declaration) => {
    const paragraph = document.createElement("p");
    paragraph.setAttribute(
      "style",
      `${declaration}; --bar: 40%; --art: url("a.png"); color: red`,
    );
    const { all } = await recordPage(
      `<section data-specify-mask>${paragraph.outerHTML}</section>`,
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain("--bar: 40%");
    expect(all).toContain("a.png");
    expect(all).toContain("color: red");
  });

  it("covers a text whose quote never ends", async () => {
    const { all } = await recordPage(
      `<section data-specify-mask><p style="color: red; --label: 'Secret">Hi</p></section>`,
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain("color: red");
  });

  it.each([
    `background: url("a--b.png?v:1"); color: red; width: 4px`,
    `--art: 1 /* the card's */; --bar: 40%; color: red; width: 4px`,
    `--art: url("it's.png"); color: red; width: 4px`,
  ])("keeps the whole style of %s", async (style) => {
    const paragraph = document.createElement("p");
    paragraph.setAttribute("style", style);
    const { all } = await recordPage(
      `<section data-specify-mask>${paragraph.outerHTML}</section>`,
    );
    for (const kept of ["--bar: 40%", "a--b.png?v:1", "it's.png"]) {
      if (style.includes(kept)) expect(all).toContain(kept);
    }
    expect(all).toContain("color: red");
    expect(all).toContain("width: 4px");
  });

  it.each(["/* Secret */ color: red", `--label: "Secret\n"; color: red`])(
    "covers what the browser reads nothing from, as in %j",
    async (style) => {
      const paragraph = document.createElement("p");
      paragraph.setAttribute("style", style);
      const { all } = await recordPage(
        `<section data-specify-mask>${paragraph.outerHTML}</section>`,
      );
      expect(all).toContain('"style"');
      expect(all).not.toContain("Secret");
    },
  );

  it("reads a very long style at once", async () => {
    const paragraph = document.createElement("p");
    paragraph.setAttribute("style", `color: red; ${"-".repeat(200_000)}`);
    const started = performance.now();
    await recordPage(
      `<section data-specify-mask>${paragraph.outerHTML}</section>`,
    );
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("covers an attribute of its own on a drawing", async () => {
    const { all } = await recordPage(
      '<section data-specify-mask><svg><g tooltip="Secret" patient-name="Secret" text-label="Secret" color-name="Secret" stroke-width="2" x1="4"></g></svg></section>',
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain('"stroke-width":"2"');
    expect(all).toContain('"x1":"4"');
  });

  it("keeps the effects and the motion of a drawing", async () => {
    const attributes = {
      baseFrequency: "0.05",
      numOctaves: "2",
      seed: "3",
      k1: "0.5",
      slope: "0.4",
      intercept: "0.1",
      kernelMatrix: "1 0 0 1",
      surfaceScale: "5",
      specularExponent: "20",
      azimuth: "45",
      pointsAtX: "7",
      xChannelSelector: "R",
      "transform-origin": "4 4",
      "mask-type": "alpha",
      startOffset: "10%",
      keyPoints: "0;1",
      additive: "sum",
      repeatDur: "4s",
    };
    const drawing = document.createElementNS("http://www.w3.org/2000/svg", "g");
    for (const [name, value] of Object.entries(attributes)) {
      drawing.setAttribute(name, value);
    }
    const { all } = await recordPage(
      "<section data-specify-mask><svg></svg></section>",
      () => {
        find("svg").append(drawing);
      },
    );
    for (const [name, value] of Object.entries(attributes)) {
      expect(all).toContain(`${JSON.stringify(name)}:${JSON.stringify(value)}`);
    }
  });

  it("covers a comment in the page's code", async () => {
    const { all } = await recordPage(
      "<section data-specify-mask><!-- Secret --></section>",
    );
    expect(all).not.toContain("Secret");
  });

  it("keeps what the replay needs to look right", async () => {
    const attributes = {
      class: "card wide",
      style: "width: 40%",
      id: "card",
      role: "tab",
      "data-state": "open",
      "data-side": "bottom",
      "aria-expanded": "true",
      "aria-current": "page",
      hidden: "",
      dir: "rtl",
      width: "120",
      colspan: "2",
      src: "https://site.test/a.png",
      sandbox: "allow-same-origin",
      "data-popper-placement": "top-start",
    };
    const { all } = await recordPage(
      `<section data-specify-mask><img ${Object.entries(attributes)
        .map(([name, value]) => `${name}="${value}"`)
        .join(" ")} /></section>`,
    );
    for (const [name, value] of Object.entries(attributes)) {
      expect(all).toContain(`${JSON.stringify(name)}:${JSON.stringify(value)}`);
    }
  });

  it("keeps the masked name as long as it was, so the page keeps its shape", async () => {
    const { all } = await recordPage(
      '<input data-specify-mask placeholder="Two words" />',
    );
    expect(all).toContain('"placeholder":"*** *****"');
  });
});

describe("the names around a masked part", () => {
  it("leaves out a name that may repeat it, and keeps the rest", async () => {
    const { all } = await recordPage(
      '<div title="Secret" data-theme="ocean"><b data-specify-mask>Secret</b></div><p title="Public">Hi</p>',
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain('"data-theme":"ocean"');
    expect(all).toContain('"title":"Public"');
  });

  it("leaves out what a custom select says of itself but its name", async () => {
    const { all } = await recordPage(
      '<button role="combobox" aria-label="Country" title="Secret" value="Secret" data-value="Secret" data-state="closed"></button><div contenteditable="true"><input data-name="Secret" /></div>',
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain('"aria-label":"Country"');
    expect(all).toContain('"data-state":"closed"');
  });

  it("leaves out the label of a component that may repeat it", async () => {
    const { all } = await recordPage(
      '<x-field label="Secret"><b data-specify-mask>Secret</b></x-field><x-field label="Public"></x-field>',
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain('"label":"Public"');
  });

  it.each(["placeholder", "data-placeholder", "aria-placeholder"])(
    "keeps the %s of an editor, the prompt it shows while empty",
    async (name) => {
      const { all } = await recordPage(
        `<div contenteditable="true" ${name}="Write here"></div>`,
      );
      expect(all).toContain("Write here");
    },
  );

  it("drops the name of a choice in a custom select, or two would undo each other", async () => {
    const { all } = await recordPage(
      '<div role="combobox"><input type="radio" name="one" value="Secret" /><input type="radio" name="two" /></div>',
      () => {
        (find("input") as HTMLInputElement).click();
      },
    );
    expect(all).toContain('"isChecked":true');
    expect(all).not.toContain("Secret");
    expect(all).not.toMatch(/"name":"(one|two|\*+)"/);
  });

  it("keeps the groups of a native select", async () => {
    const { all } = await recordPage(
      '<select><optgroup label="Europe"><option>France</option></optgroup></select>',
    );
    expect(all).toContain('"label":"Europe"');
  });

  it.each(["data-specify-mask", "data-specify-block"])(
    "leaves out the source of a frame that holds %s",
    async (mark) => {
      const { all } = await recordPage(
        `<iframe srcdoc="<p ${mark}>Secret</p>"></iframe><iframe sandbox srcdoc="<p ${mark}>Secret</p>"></iframe>`,
        () => {
          find("iframe").setAttribute("srcdoc", `<p ${mark}>Secret two</p>`);
        },
      );
      expect(all).not.toContain("Secret");
    },
  );

  it("reads a mark whatever its letters look like", async () => {
    const { all } = await recordPage(
      '<iframe sandbox srcdoc="<p DATA-SPECIFY-MASK>Secret</p>"></iframe>',
    );
    expect(all).not.toContain("Secret");
  });

  it.each(['<input value="Secret">', "<textarea>Secret</textarea>"])(
    "leaves out the source of a frame nobody can read that holds %s",
    async (field) => {
      const { all } = await recordPage("<iframe sandbox></iframe>", () => {
        find("iframe").setAttribute("srcdoc", field);
      });
      expect(all).toContain('"tagName":"iframe"');
      expect(all).not.toContain("Secret");
    },
  );

  it("keeps the source of a frame that is sandboxed once it is there", async () => {
    const { all } = await recordPage("<main></main>", () => {
      const frame = document.createElement("iframe");
      find("main").append(frame);
      frame.setAttribute("sandbox", "allow-scripts");
      frame.setAttribute("srcdoc", "<p>Public</p>");
    });
    expect(all).toContain("<p>Public</p>");
  });

  it("leaves out what stands in for a frame", async () => {
    const { all } = await recordPage("<main></main>", () => {
      const frame = document.createElement("iframe");
      frame.textContent = "<p data-specify-mask>Secret</p>";
      find("main").append(frame);
    });
    expect(all).toContain('"tagName":"iframe"');
    expect(all).not.toContain("Secret");
  });

  it("leaves out what stands in for the page without scripts", async () => {
    const noscript = document.createElement("noscript");
    noscript.textContent = "<p data-specify-mask>Secret</p>";
    const { all } = await recordPage("<main></main>", () => {
      find("main").append(noscript);
    });
    expect(all).toContain('"tagName":"noscript"');
    expect(all).not.toContain("Secret");
  });

  it("leaves out what a custom select holds, and keeps its own name", async () => {
    const { all } = await recordPage(
      '<button role="combobox" aria-label="Country"><span title="Secret">Secret</span></button><div role="combobox"><input placeholder="Search" /></div>',
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain('"aria-label":"Country"');
    expect(all).toContain('"placeholder":"Search"');
  });
});

describe("a masked web component or frame", () => {
  it("masks a component with nothing but its shadow root", async () => {
    const { all } = await recordPage(
      "<x-card data-specify-mask></x-card>",
      undefined,
      '<p title="Secret">Secret</p>',
    );
    expect(all).toContain('"isShadow":true');
    expect(all).not.toContain("Secret");
  });

  it("masks what its shadow root adds, changes and rewrites later", async () => {
    const { after } = await recordPage(
      "<x-card data-specify-mask>Hi</x-card>",
      () => {
        const root = shadowOf("x-card");
        const paragraph = root.querySelector("p");
        if (paragraph?.firstChild) paragraph.firstChild.nodeValue = "Secret";
        paragraph?.setAttribute("title", "Secret");
        root.append(italic("Secret"));
      },
      "<p>One</p>",
    );
    expect(after).toContain('"tagName":"i"');
    expect(after).toMatch(/"texts":\[\{/);
    expect(after).not.toContain("Secret");
  });

  it("masks a frame whose page changes", async () => {
    const { all, after } = await recordPage(
      "<iframe data-specify-mask></iframe>",
      () => {
        const page = (find("iframe") as HTMLIFrameElement).contentDocument;
        if (!page) throw new Error("No page in the frame");
        page.body.innerHTML = '<p title="Secret">Secret</p>';
      },
    );
    expect(after).toContain('"tagName":"p"');
    expect(all).not.toContain("Secret");
  });

  it("masks what a component changed right before it left the page", async () => {
    const { all } = await recordPage(
      "<section data-specify-mask><x-card></x-card></section>",
      () => {
        const paragraph = shadowOf("x-card").querySelector("p");
        if (paragraph?.firstChild) paragraph.firstChild.nodeValue = "Secret";
        paragraph?.setAttribute("title", "Secret");
        find("x-card").remove();
      },
      "<p>One</p>",
    );
    expect(all).not.toContain("Secret");
  });

  it("records no choice made in a blocked component", async () => {
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.value = "Secret";
    const { all } = await recordPage(
      "<x-card data-specify-block></x-card>",
      () => {
        shadowOf("x-card").append(radio);
        setTimeout(() => {
          radio.checked = true;
        });
      },
      "<p>One</p>",
    );
    expect(radio.checked).toBe(true);
    expect(all).not.toContain("Secret");
  });

  it("masks what is slotted into a mask, at first and later", async () => {
    const { all, after } = await recordPage(
      '<x-card>Secret<p title="Secret">Secret</p></x-card><p title="Public">Public</p>',
      () => {
        const paragraph = find("x-card p");
        if (paragraph.firstChild) paragraph.firstChild.nodeValue = "Secret two";
        paragraph.setAttribute("title", "Secret two");
        find("x-card").append(italic("Secret three"));
      },
      "<div data-specify-mask><b><slot></slot></b></div>",
    );
    expect(after).toContain('"tagName":"i"');
    expect(all).not.toContain("Secret");
    expect(all).toContain('"textContent":"Public"');
  });

  it("records nothing of what is slotted into a blocked part", async () => {
    const { all } = await recordPage(
      '<x-card>Secret<p title="Secret">Secret</p></x-card>',
      () => {
        find("x-card p").setAttribute("title", "Secret two");
        find("x-card").append(italic("Secret three"));
      },
      "<div data-specify-block><slot></slot></div>",
    );
    expect(all).toContain('"rr_width"');
    expect(all).not.toContain("Secret");
  });

  it("goes past a page's own element named host", async () => {
    // As the browser gives the element of that name, before any other property.
    const form = document.createElement("form");
    Object.defineProperty(document, "host", {
      configurable: true,
      value: form,
    });
    document.body.append(form);
    try {
      const { all } = await recordPage('<form name="host" title="Hi"></form>');
      expect(all).toContain('"title":"Hi"');
    } finally {
      Reflect.deleteProperty(document, "host");
    }
  });

  // A form gives its field of that name for any of its properties. jsdom does
  // not, and its own selectors can't do without `parentNode` or `nodeType`.
  it.each(["matches", "closest", "children", "querySelector", "namespaceURI"])(
    "records a form with a field named %s",
    async (name) => {
      const { all } = await recordPage(
        `<section data-specify-mask><form title="Secret"><input name="${name}" /><b>Secret</b></form></section><form class="wide"><input name="${name}" />Public</form>`,
        () => {
          find("section form").append(italic("Secret"));
        },
        undefined,
        // While the event is ours: the library has its own way around this.
        (mask) => {
          const forms = Array.from(document.forms);
          for (const form of forms) {
            const value = form.elements.namedItem(name);
            Object.defineProperty(form, name, { configurable: true, value });
          }
          try {
            mask();
          } finally {
            for (const form of forms) Reflect.deleteProperty(form, name);
          }
        },
      );
      expect(all).toContain('"tagName":"i"');
      expect(all).toContain('"class":"wide"');
      expect(all).toContain('"textContent":"Public"');
      expect(all).not.toContain("Secret");
    },
  );

  it("records nothing of a blocked component's shadow root", async () => {
    const { all } = await recordPage(
      "<x-card data-specify-block></x-card>",
      () => {
        shadowOf("x-card").append(italic("Secret"));
      },
      "<p>Secret</p>",
    );
    expect(all).toContain('"rr_width"');
    expect(all).not.toContain("Secret");
    expect(all).not.toContain('"tagName":"i"');
  });
});

describe("a recorded node the page has no node for", () => {
  it("leaves nothing of it", () => {
    const text = { type: 3 as const, id: 2, textContent: "Secret" };
    const event = {
      type: 2 as const,
      timestamp: 1,
      data: {
        node: { type: 0 as const, id: 1, childNodes: [text] },
        initialOffset: { top: 0, left: 0 },
      },
    } as unknown as eventWithTime;
    maskPrivateContent(event, () => null);
    expect(JSON.stringify(event)).not.toContain("Secret");
  });
});

describe("a field the recorder does not mask by itself", () => {
  it.each(["hidden", "file"])("masks the value of a %s input", async (type) => {
    const { all } = await recordPage(
      `<input type="${type}" value="Secret" />`,
      () => {
        const input = find("input") as HTMLInputElement;
        if (type === "hidden") input.value = "Secret two";
        input.setAttribute("value", "Secret three");
        input.dispatchEvent(new Event("change", { bubbles: true }));
      },
    );
    expect(all).not.toContain("Secret");
  });

  it.each([
    '<input type="email" value="Secret" />',
    '<input type="password" value="Secret" />',
    "<textarea>Secret</textarea>",
  ])("masks what %s held before it was cleared", async (field) => {
    const { all } = await recordPage(field, () => {
      (find("body > *") as HTMLInputElement).value = "";
      record.takeFullSnapshot();
    });
    expect(all).not.toContain("Secret");
  });

  it("masks the text a box that grows copies from its field", async () => {
    const { all } = await recordPage(
      '<div data-replicated-value="" data-size="lg"><textarea></textarea></div>',
      () => {
        (find("textarea") as HTMLTextAreaElement).value = "Secret";
        find("div").setAttribute("data-replicated-value", "Secret");
      },
    );
    expect(all).not.toContain("Secret");
    expect(all).toContain('"data-size":"lg"');
  });

  it.each([
    ["behind the field", '<div data-copy="Secr"><textarea></textarea></div>'],
    [
      "cut at its spaces",
      '<div data-copy=" Secret "><textarea></textarea></div>',
    ],
    [
      "further out",
      '<div data-copy="Secret"><p><span><textarea></textarea></span></p></div>',
    ],
    ["in a title", '<div title="Secret"><textarea></textarea></div>'],
  ])("masks a copy that is %s", async (_, html) => {
    const { all } = await recordPage(html, () => {
      (find("textarea") as HTMLTextAreaElement).value = "Secret";
      record.takeFullSnapshot();
    });
    const last = all.slice(all.lastIndexOf('"tagName":"body"'));
    expect(last).toContain('"tagName":"textarea"');
    expect(last).not.toContain("Secr");
  });

  it("reads the fields around many attributes once", async () => {
    const names = Array.from({ length: 50 }, (_, at) => `data-n${at}="copy"`);
    const read = vi.spyOn(HTMLTextAreaElement.prototype, "value", "get");
    document.body.innerHTML = `<div ${names.join(" ")}><textarea></textarea></div>`;
    const node = { type: 2, id: 1, tagName: "div", childNodes: [] };
    const attributes = Object.fromEntries(
      names.map((name) => [name.slice(0, name.indexOf("=")), "copy"]),
    );
    const event = { type: 2, data: { node: { ...node, attributes } } };
    maskPrivateContent(event as unknown as eventWithTime, () => find("div"));
    expect(read).toHaveBeenCalledOnce();
    read.mockRestore();
  });

  it("masks a copy of what a native select has picked", async () => {
    const { all } = await recordPage(
      '<div data-picked="secret"><select><option value="secret">One</option></select></div>',
    );
    expect(all).toContain('"data-picked":"******"');
  });

  it("masks the value a web component is given", async () => {
    const { all } = await recordPage('<x-input value="Secret"></x-input>');
    expect(all).toContain('"tagName":"x-input"');
    expect(all).not.toContain("Secret");
  });

  it("keeps what the page is styled by around a choice or a field", async () => {
    const { all } = await recordPage(
      '<label data-choice="dark"><input type="radio" value="dark" /></label><div data-size="lg"><input value="lg" /></div><article data-look="dark"><div><div><div><select><option>dark</option></select></div></div></div></article>',
    );
    expect(all).toContain('"data-choice":"dark"');
    expect(all).toContain('"data-size":"lg"');
    expect(all).toContain('"data-look":"dark"');
  });

  it("leaves out an option marked as picked by a script", async () => {
    const { after } = await recordPage(
      "<select><option>One</option><option>Two</option></select>",
      () => {
        find("option:last-child").setAttribute("selected", "selected");
      },
    );
    expect(after).not.toContain("selected");
  });

  it("masks the text of an editor made of a whole frame", async () => {
    const { after } = await recordPage("<iframe></iframe>", () => {
      const page = (find("iframe") as HTMLIFrameElement).contentDocument;
      if (!page) throw new Error("No page in the frame");
      Object.defineProperty(page, "designMode", { value: "on" });
      page.body.append(italic("Secret"));
    });
    expect(after).toContain('"tagName":"i"');
    expect(after).not.toContain("Secret");
  });

  it("masks a frame inside the frame of an editor", async () => {
    const { after } = await recordPage("<iframe></iframe>", () => {
      const page = (find("iframe") as HTMLIFrameElement).contentDocument;
      if (!page) throw new Error("No page in the frame");
      Object.defineProperty(page, "designMode", { value: "on" });
      page.body.innerHTML = "<iframe></iframe>";
      const inner = page.querySelector("iframe")?.contentDocument;
      if (!inner) throw new Error("No page in the inner frame");
      inner.body.append(italic("Secret"));
    });
    expect(after).toContain('"tagName":"i"');
    expect(after).not.toContain("Secret");
  });

  it("keeps the label of a button made of an input", async () => {
    const { all } = await recordPage('<input type="submit" value="Send" />');
    expect(all).toContain('"value":"Send"');
  });
});

describe("the secrets of addresses in a page", () => {
  const SECRET = "4f1a9c0be27d";
  const HIDDEN = "/invite?token=%5Bredacted%5D";

  it.each([
    `<a href="/invite?token=${SECRET}">Invite</a>`,
    `<a href="/invite/${SECRET}">Invite</a>`,
    `<map><area href="/invite?token=${SECRET}"></map>`,
    `<form action="/invite?token=${SECRET}"></form>`,
    `<button formaction="/invite?token=${SECRET}">Join</button>`,
    `<button data-clipboard-text="https://app.example/invite?token=${SECRET}">Copy</button>`,
    `<div data-props='{"link":"/invite?token=${SECRET}"}'></div>`,
    `<button title="Copies /invite?token=${SECRET}">Copy</button>`,
    `<svg><a xlink:href="/invite?token=${SECRET}"></a></svg>`,
    `<link rel="prefetch" href="/invite?token=${SECRET}">`,
    `<a href="/login?next=${encodeURIComponent(`/invite?token=${SECRET}`)}">Log in</a>`,
  ])("are hidden in %s", async (html) => {
    const { all } = await recordPage(html);
    expect(all).toContain("invite");
    expect(all).toContain("redacted");
    expect(all).not.toContain(SECRET);
  });

  it("are hidden in the address of a frame that nobody can read", () => {
    const frame = document.createElement("iframe");
    const attributes = { rr_src: `https://maps.example/?token=${SECRET}` };
    const node = { type: 2, id: 1, tagName: "iframe", attributes };
    const event = { type: 2, data: { node: { ...node, childNodes: [] } } };
    maskPrivateContent(event as unknown as eventWithTime, () => frame);
    expect(event.data.node.attributes.rr_src).toBe(
      "https://maps.example/?token=%5Bredacted%5D",
    );
  });

  it("are hidden in a link that is added or changed later", async () => {
    const { after } = await recordPage(
      '<a id="old" href="/team">Team</a>',
      () => {
        find("#old").setAttribute("href", `/invite?token=${SECRET}`);
        const link = document.createElement("a");
        link.href = `/invite?token=second-${SECRET}`;
        document.body.append(link);
      },
    );
    expect(after.split(HIDDEN)).toHaveLength(3);
    expect(after).not.toContain(SECRET);
  });

  it("leaves the address of what a replay loads whole", async () => {
    const image = "/photo.png?signature=c81e728d9d4c";
    const sheet = "/site.css?signature=9b1deb4d3b7d";
    const { all } = await recordPage(
      `<a href="${image}"><img src="${image}" srcset="${image} 2x"></a><video poster="${image}"></video><link rel="preload" as="style" href="${sheet}"><link rel="stylesheet" href="${sheet}">`,
    );
    expect(all.split(image)).toHaveLength(4);
    expect(all.split(sheet)).toHaveLength(2);
    expect(all.split("signature=%5Bredacted%5D")).toHaveLength(3);
  });

  it("leaves other addresses and attributes as they are", async () => {
    const { all } = await recordPage(
      `<a class="w-1/2" data-path="a/b?c#d" href="https://shop.example/orders/9f8b7c6d-1a2b-4c3d-8e4f-5a6b7c8d9e0f?page=2#top">Order</a>`,
    );
    expect(all).toContain('"class":"w-1/2"');
    expect(all).toContain('"data-path":"a/b?c#d"');
    expect(all).toContain(
      "https://shop.example/orders/9f8b7c6d-1a2b-4c3d-8e4f-5a6b7c8d9e0f?page=2#top",
    );
  });
});

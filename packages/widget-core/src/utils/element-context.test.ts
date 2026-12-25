// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { captureElementContext } from "./element-context.js";

const SELECTORS = {};

function contextOf(html: string, selector: string) {
  document.body.innerHTML = html;
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Nothing matches ${selector}.`);
  return captureElementContext(element, SELECTORS);
}

describe("captureElementContext", () => {
  it("describes an element and the text around it", () => {
    const { elementDescription, nearbyText } = contextOf(
      "<p>Plans</p><button id='target'>Save changes</button><p>Help</p>",
      "#target",
    );
    expect(elementDescription).toBe('button "Save changes"');
    expect(nearbyText).toBe("Plans | Save changes | Help");
  });

  it.each([
    ["<p id='target' data-specify-mask>Account of Siti</p>", "#target"],
    ["<p id='target'>Open <span data-specify-mask>Siti</span></p>", "#target"],
    ["<div data-specify-block><p id='target'>Siti</p></div>", "#target"],
    ["<p id='target'>Name</p><p data-specify-mask>Siti</p>", "#target"],
    ["<p data-specify-block>Siti</p><p id='target'>Name</p>", "#target"],
    ["<div id='target' contenteditable='true'><p>Siti</p></div>", "#target"],
    ["<textarea id='target'>Siti</textarea>", "#target"],
    [
      "<button id='target' role='combobox'><span>Siti</span></button>",
      "#target",
    ],
    ["<p id='target'>Note</p><div><textarea>Siti</textarea></div>", "#target"],
    [
      "<img id='target' data-specify-mask alt='Photo of Siti' src='/a.jpg'>",
      "#target",
    ],
    [
      "<div contenteditable='true'><img id='target' alt='Siti' src='/a.jpg'></div>",
      "#target",
    ],
    [
      "<button role='combobox'><img id='target' alt='Siti'><span>Siti</span></button>",
      "#target",
    ],
    [
      "<div role='combobox'><button id='target' aria-label='Remove Siti'>x</button><input></div>",
      "#target",
    ],
    [
      "<button id='target' aria-haspopup='listbox'><span>Siti</span></button>",
      "#target",
    ],
    [
      "<div id='target' data-input-otp-container><div>Siti</div><input></div>",
      "#target",
    ],
    [
      "<button id='target' aria-label='Message Siti'><span data-specify-mask>Siti</span></button>",
      "#target",
    ],
    [
      "<a id='target' title='Siti'><img data-specify-mask alt='Siti' src='/a.jpg'></a>",
      "#target",
    ],
  ])("keeps private text out of %s", (html, selector) => {
    const { elementDescription, nearbyText } = contextOf(html, selector);
    expect(`${elementDescription} ${nearbyText}`).not.toContain("Siti");
  });

  it("says where private text was, and keeps what is not private", () => {
    const { elementDescription, nearbyText } = contextOf(
      "<p>Name</p><p id='target' data-specify-mask>Siti</p><input placeholder='Email'>",
      "#target",
    );
    expect(elementDescription).toBe("p");
    expect(nearbyText).toBe("Name | [masked]");
  });

  it("keeps the text around a private part", () => {
    const { elementDescription, nearbyText } = contextOf(
      `<label>Size <select><option>Small</option></select></label>
       <p id='target'>Open <span data-specify-mask>Siti</span> now</p>
       <label><input type='checkbox'> Accept terms</label>`,
      "#target",
    );
    expect(elementDescription).toBe('p "Open  now"');
    expect(nearbyText).toBe("Size [masked] | Open [masked] now | Accept terms");
  });

  it("names the input in the box of a combobox by its placeholder", () => {
    const { elementDescription } = contextOf(
      "<div role='combobox'><input id='target' placeholder='City'></div>",
      "#target",
    );
    expect(elementDescription).toBe('input "City"');
  });

  it("names a field by its placeholder, never by what is in it", () => {
    const { elementDescription } = contextOf(
      "<textarea id='target' placeholder='Your note'>Siti</textarea>",
      "#target",
    );
    expect(elementDescription).toBe('textarea "Your note"');
  });
});

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createPanelTranscript } from "./panel-transcript.js";
import type { Message } from "./transcript.js";

const message = (id: string, role: Message["role"], text: string): Message => ({
  id,
  role,
  text,
  live: false,
});

let transcript: ReturnType<typeof createPanelTranscript>;

function setUp(grows: "up" | "down") {
  transcript = createPanelTranscript({ userName: "Mei", grows });
  document.body.replaceChildren(transcript.handle, transcript.element);
  // jsdom lays nothing out, so the height is the one that was set.
  Object.defineProperty(transcript.element, "clientHeight", {
    get: () => Number.parseInt(transcript.element.style.height || "100", 10),
  });
  transcript.handle.setPointerCapture = () => undefined;
}

function point(type: string, clientY: number) {
  transcript.handle.dispatchEvent(
    new MouseEvent(type, { bubbles: true, composed: true, clientY }),
  );
}

function drag(from: number, to: number) {
  point("pointerdown", from);
  point("pointermove", to);
  point("pointerup", to);
}

describe("createPanelTranscript", () => {
  beforeEach(() => setUp("up"));
  afterEach(() => transcript.destroy());

  it("shows only what is being said now, whoever says it", () => {
    transcript.render([
      message("a", "assistant", "What would you like to change?"),
      message("b", "user", "The button."),
    ]);
    expect(transcript.element.textContent).toBe("Mei: The button.");
    transcript.render([
      message("b", "user", "The button."),
      message("c", "assistant", "Sure."),
      message("n", "note", "Change sent."),
    ]);
    expect(transcript.element.textContent).toBe("Assistant: Sure.");
  });

  it("is not there before anything was said", () => {
    transcript.render([]);
    expect(transcript.handle.hidden).toBe(true);
    expect(transcript.element.hidden).toBe(true);
  });

  it("is as tall as it is dragged, within its limits", () => {
    drag(300, 250);
    expect(transcript.element.style.height).toBe("150px");
    drag(300, -900);
    expect(transcript.element.style.height).toBe("340px");
    drag(300, 1500);
    expect(transcript.element.style.height).toBe("118px");
  });

  it("grows the other way at the top of the window", () => {
    transcript.destroy();
    setUp("down");
    drag(300, 350);
    expect(transcript.element.style.height).toBe("150px");
  });

  it("goes to its full height and back on a press", () => {
    drag(300, 300);
    expect(transcript.element.style.height).toBe("340px");
    drag(300, 300);
    expect(transcript.element.style.height).toBe("");
  });
});

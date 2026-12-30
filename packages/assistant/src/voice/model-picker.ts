import { modelName } from "@workspace/voice-protocol";
import type { AnswerTime, OfferedModel } from "@workspace/voice-protocol";

import { createButton, createElement, createIcon } from "../dom.js";

type PickerInput = {
  onPick: (model: string) => void;
};

/** As a person would say it: to a tenth of a second, and whole when long. */
export function formatTime(ms: number) {
  const seconds = ms / 1000;
  return `${seconds.toFixed(seconds < 9.95 ? 1 : 0)} s`;
}

/**
 * Says which model answers and how long its last answer took to begin,
 * and switches to another one, also in the middle of a conversation.
 */
export function createModelPicker({ onPick }: PickerInput) {
  const times = new Map<string, number>();
  let offered: OfferedModel[] = [];
  let current: string | null = null;

  const name = createElement("span", { className: "model-name" });
  const time = createElement("span", { className: "model-time" });
  const button = createButton(
    {
      className: "model-open",
      attributes: { "aria-haspopup": "menu", "aria-expanded": "false" },
    },
    () => setOpen(list.hidden),
    [name, time, createIcon("collapse", 14)],
  );
  const list = createElement("div", {
    className: "model-list",
    attributes: { role: "menu", "aria-label": "Model" },
  });
  list.hidden = true;
  // OpenAI asks for both of an app that runs on somebody's ChatGPT plan.
  const plan = createElement(
    "div",
    { className: "model-plan", text: "Using ChatGPT plan. " },
    [
      createElement("a", {
        text: "Manage usage",
        attributes: {
          href: "https://chatgpt.com/settings/usage",
          target: "_blank",
          rel: "noreferrer",
        },
      }),
    ],
  );
  plan.hidden = true;
  const element = createElement("div", { className: "model" }, [
    button,
    list,
    plan,
  ]);
  element.hidden = true;

  // On the window: a press stops there before it reaches anything in here.
  function onPressElsewhere(event: PointerEvent) {
    if (!event.composedPath().includes(element)) setOpen(false);
  }

  function setOpen(open: boolean) {
    if (open === !list.hidden) return;
    list.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    window.removeEventListener("pointerdown", onPressElsewhere, true);
    if (!open) return;
    window.addEventListener("pointerdown", onPressElsewhere, true);
    list.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
  }

  function nameOf(model: string) {
    return offered.find(({ id }) => id === model)?.name ?? modelName(model);
  }

  function createRow(model: string) {
    const measured = times.get(model);
    return createButton(
      {
        className: "model-row",
        attributes: {
          role: "menuitemradio",
          "aria-checked": String(model === current),
        },
      },
      () => {
        setOpen(false);
        button.focus();
        if (model !== current) onPick(model);
      },
      [
        createIcon("check", 14),
        createElement("span", { text: nameOf(model) }),
        createElement("span", {
          className: "model-time",
          text: measured === undefined ? "" : formatTime(measured),
        }),
      ],
    );
  }

  function render() {
    element.hidden = current === null;
    if (current === null) return;
    const measured = times.get(current);
    name.textContent = nameOf(current);
    time.textContent = measured === undefined ? "" : formatTime(measured);
    button.setAttribute("aria-label", `Model: ${nameOf(current)}`);
    const listed = new Set([...offered.map(({ id }) => id), current]);
    const focused = list.contains(
      (list.getRootNode() as ShadowRoot).activeElement,
    );
    list.replaceChildren(
      createElement("div", { className: "model-head" }, [
        createElement("span", { text: "Model" }),
        createElement("span", { text: "First words" }),
      ]),
      ...[...listed].map(createRow),
    );
    if (focused) {
      list.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
    }
  }

  element.addEventListener("keydown", (event) => {
    if (list.hidden) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
      button.focus();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const rows = [...list.querySelectorAll<HTMLElement>(".model-row")];
    const at = rows.findIndex((row) => row === event.target);
    rows[(at + step + rows.length) % rows.length]?.focus();
  });

  return {
    element,
    /** What there is to switch to. */
    setOffered(models: OfferedModel[]) {
      offered = models;
      render();
    },
    /** The one that answers from now on. */
    setCurrent(model: string) {
      if (model === current) return;
      current = model;
      render();
    },
    /** Whether a ChatGPT plan pays for the answers. */
    setPlan(isUsed: boolean) {
      plan.hidden = !isUsed;
    },
    /** How long an answer took to begin. */
    setTime({ model, firstTextMs }: AnswerTime) {
      if (times.get(model) === firstTextMs) return;
      times.set(model, firstTextMs);
      render();
    },
    destroy() {
      setOpen(false);
      element.remove();
    },
  };
}

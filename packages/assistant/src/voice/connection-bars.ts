import { createButton, createElement } from "../dom.js";
import { addPath, createSvg } from "../menu-art.js";
import type { ConnectionReading } from "./connection-status.js";

const BARS = ["M5 19v-4", "M12 19v-8.5", "M19 19V5.5"];
const CUT = "M3 3.5L20.5 21";

const isTrouble = ({ isStopped, level }: ConnectionReading) =>
  isStopped || level === "weak";

/**
 * How the User's own internet does, as bars of signal. What they mean is said
 * on hover, focus and press, and aloud by a screen reader when it gets bad or
 * good again.
 */
export function createConnectionBars() {
  const sign = createSvg("connection-sign", 20);
  for (const d of BARS) addPath(sign, "connection-bar", d);
  addPath(sign, "connection-cut", CUT);
  const tip = createElement("span", { className: "connection-tip" });
  tip.hidden = true;
  const button = createButton({}, openTip, [sign, tip]);
  const status = createElement("span", {
    className: "unseen",
    attributes: { role: "status" },
  });
  const element = createElement("div", { className: "connection" }, [
    button,
    status,
  ]);
  let hadTrouble = false;

  const showTip = () => {
    tip.hidden = false;
  };
  const hideTip = () => {
    tip.hidden = true;
  };
  function openTip() {
    // Safari does not focus a button by itself, and losing focus closes the tip.
    button.focus();
    showTip();
  }
  button.addEventListener("pointerenter", showTip);
  button.addEventListener("focus", showTip);
  button.addEventListener("pointerleave", () => {
    if (!button.matches(":focus")) hideTip();
  });
  button.addEventListener("blur", hideTip);
  button.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || tip.hidden) return;
    // Only the tip goes: the panel closes on the next one.
    event.stopPropagation();
    hideTip();
  });

  return {
    element,
    show(reading: ConnectionReading) {
      const { level, text, isStopped } = reading;
      const isKnown = level !== "none";
      button.dataset.level = level;
      button.setAttribute("aria-label", text);
      tip.textContent = text;
      // What stopped the conversation is said by the panel's notice.
      const isSaid = isKnown && !isStopped && (hadTrouble || level === "weak");
      status.textContent = isSaid ? text : "";
      if (isKnown) hadTrouble = isTrouble(reading);
    },
  };
}

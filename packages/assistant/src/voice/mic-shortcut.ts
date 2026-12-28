import { isComposing } from "@workspace/widget-core";

/** Also on an iPad or iPhone, whose browsers name the Mac's system too. */
const isApple = () => navigator.userAgent.includes("Mac OS X");

/** How the shortcut is written on this system, for the eye and for ARIA. */
export function nameMicShortcut() {
  return isApple()
    ? { text: "⌘D", aria: "Meta+D" }
    : { text: "Ctrl+D", aria: "Control+D" };
}

function isMicShortcut(event: KeyboardEvent) {
  const { key, code, metaKey, ctrlKey, shiftKey, altKey } = event;
  const [wanted, other] = isApple() ? [metaKey, ctrlKey] : [ctrlKey, metaKey];
  if (!wanted || other || shiftKey || altKey || isComposing(event)) {
    return false;
  }
  // A keyboard without Latin letters, such as a Greek one, has it where D is.
  const isLatin = /^[ -~]$/.test(key);
  return isLatin ? key.toLowerCase() === "d" : code === "KeyD";
}

type MicShortcutInput = {
  /** Whether a click could land on the microphone's button right now. */
  isInReach: () => boolean;
  onPress: () => void;
};

/**
 * Answers each key press of a window. The shortcut is the browser's for a
 * bookmark and may be one of the site's, so it is only taken from them while
 * the button that does the same is there to be pressed.
 */
export function createMicShortcut({ isInReach, onPress }: MicShortcutInput) {
  return (event: KeyboardEvent) => {
    // Prevented by now, the site was first and has done something with it.
    if (!isMicShortcut(event) || event.defaultPrevented || !isInReach()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // Held down, it comes again, and would reach the browser if left alone.
    if (!event.repeat) onPress();
  };
}

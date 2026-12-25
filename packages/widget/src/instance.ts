import type { DiagnosticTrail, FeedbackItem } from "@workspace/widget-core";

import { createListeners, isSameState } from "./state.js";
import type { WidgetState } from "./state.js";

export type Widget = {
  /** Shows the Widget after `hide()`. */
  show: () => void;
  /** Removes the Widget from the page until `show()`. */
  hide: () => void;
  readonly isVisible: boolean;
  /** Shows the Widget and enters annotation mode. */
  startAnnotation: () => void;
  /** Every Feedback item of the Project loaded so far. */
  readonly feedbackItems: readonly FeedbackItem[];
  /** Hides or shows every pin, like the markers control. */
  togglePins: () => void;
  readonly showPins: boolean;
  /**
   * Calls `listener` after `isVisible`, `feedbackItems` or `showPins` changes.
   * Returns a function that removes the listener. `destroy()` removes every
   * listener.
   */
  subscribe: (listener: () => void) => () => void;
  /** Unmounts the Widget and restores every global it patched. */
  destroy: () => void;
};

/** What the Widget can do for code that runs it, and not for the site. */
export type HostedWidget = Widget & {
  /**
   * Opens the comment of an open Feedback at `anchor`, for a pin that was drawn
   * by somebody else. `onClose` is told when it is closed. Returns the function
   * that closes it.
   */
  openComment: (
    item: FeedbackItem,
    anchor: HTMLElement,
    onClose: () => void,
  ) => () => void;
  /**
   * The Diagnostic Trail as of now, for a Feedback that the code running the
   * Widget sends itself. `undefined` with `captureDiagnostics: false`.
   */
  readDiagnosticTrail: () => DiagnosticTrail | undefined;
};

export function createInertWidget(): HostedWidget {
  return {
    show: () => undefined,
    hide: () => undefined,
    isVisible: false,
    startAnnotation: () => undefined,
    feedbackItems: [],
    togglePins: () => undefined,
    showPins: true,
    subscribe: () => () => undefined,
    openComment: () => () => undefined,
    readDiagnosticTrail: () => undefined,
    destroy: () => undefined,
  };
}

// A stable reference, so a snapshot read before mount never looks like a change.
const NO_FEEDBACK: readonly FeedbackItem[] = [];

export type DeferredWidget = {
  widget: Widget;
  /** Hands over to the mounted Widget once the config is known. */
  attach: (mounted: Widget) => void;
  readonly destroyed: boolean;
};

// `init` returns synchronously but mounts only after the config request, so
// the instance buffers `show`, `hide`, `startAnnotation` and `togglePins` and
// forwards them once attached.
export function createDeferredWidget(
  onDestroy: () => void = () => undefined,
): DeferredWidget {
  let mounted: Widget | null = null;
  let wantsVisible = true;
  let wantsAnnotation = false;
  let wantsPins = true;
  let destroyed = false;
  let unsubscribeMounted: (() => void) | null = null;
  const listeners = createListeners();

  const snapshot = (): WidgetState => ({
    isVisible: widget.isVisible,
    feedbackItems: widget.feedbackItems,
    showPins: widget.showPins,
  });

  const widget: Widget = {
    show() {
      if (destroyed) return;
      wantsVisible = true;
      mounted?.show();
    },
    hide() {
      if (destroyed) return;
      wantsVisible = false;
      wantsAnnotation = false;
      mounted?.hide();
    },
    startAnnotation() {
      if (destroyed) return;
      wantsVisible = true;
      if (mounted) mounted.startAnnotation();
      else wantsAnnotation = true;
    },
    get isVisible() {
      return mounted?.isVisible ?? false;
    },
    get feedbackItems() {
      return mounted?.feedbackItems ?? NO_FEEDBACK;
    },
    togglePins() {
      if (destroyed) return;
      if (mounted) mounted.togglePins();
      else {
        wantsPins = !wantsPins;
        listeners.notify();
      }
    },
    get showPins() {
      return mounted?.showPins ?? wantsPins;
    },
    subscribe: listeners.subscribe,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      onDestroy();
      listeners.clear();
      unsubscribeMounted?.();
      unsubscribeMounted = null;
      mounted?.destroy();
      mounted = null;
    },
  };

  return {
    widget,
    attach(next) {
      if (destroyed || mounted) {
        next.destroy();
        return;
      }
      const before = snapshot();
      mounted = next;
      if (!wantsVisible) next.hide();
      if (wantsAnnotation) next.startAnnotation();
      if (next.showPins !== wantsPins) next.togglePins();
      unsubscribeMounted = next.subscribe(listeners.notify);
      if (!isSameState(before, snapshot())) listeners.notify();
    },
    get destroyed() {
      return destroyed;
    },
  };
}

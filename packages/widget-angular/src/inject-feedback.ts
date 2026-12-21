import { inject } from "@angular/core";
import type { Signal } from "@angular/core";
import { FEEDBACK_SLOT } from "./feedback-slot.js";
import type { FeedbackItem } from "./feedback-slot.js";
import { SPECIFY_OPTIONS } from "./provide-specify.js";

export type InjectFeedbackReturn = {
  show: () => void;
  hide: () => void;
  isVisible: Signal<boolean>;
  startAnnotation: () => void;
  feedbackItems: Signal<readonly FeedbackItem[]>;
  togglePins: () => void;
  showPins: Signal<boolean>;
};

/**
 * Programmatic control of the feedback widget. Must be called in an injection
 * context below `provideSpecify`.
 */
export function injectFeedback(): InjectFeedbackReturn {
  if (!inject(SPECIFY_OPTIONS, { optional: true })) {
    throw new Error(
      "injectFeedback must be used in an application that provides provideSpecify: add provideSpecify({ projectId }) to the providers of your application config",
    );
  }
  const slot = inject(FEEDBACK_SLOT);

  return {
    show: () => slot.instance?.show(),
    hide: () => slot.instance?.hide(),
    isVisible: slot.isVisible,
    startAnnotation: () => slot.instance?.startAnnotation(),
    feedbackItems: slot.feedbackItems,
    togglePins: () => slot.instance?.togglePins(),
    showPins: slot.showPins,
  };
}

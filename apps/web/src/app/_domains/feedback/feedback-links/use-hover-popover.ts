import { useEffect, useRef, useState } from "react";

// Long enough to cross a list without opening each popover on the way.
const OPEN_DELAY_MS = 120;
// Long enough to move from the button to what it opened.
const CLOSE_DELAY_MS = 200;

/**
 * A popover that a mouse opens by resting on its button, and that a press pins
 * open: by the mouse, a finger or the keyboard. Only a pinned one takes the
 * focus, so passing over a button never moves it.
 */
export function useHoverPopover() {
  const [isOpen, setIsOpen] = useState(false);
  // Kept while it closes, which is when Radix asks where the focus goes.
  const [isPinned, setIsPinned] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function schedule(change: () => void, delayMs: number) {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(change, delayMs);
  }

  const hoverProps = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (isOpen) return clearTimeout(timerRef.current);
      schedule(() => {
        setIsPinned(false);
        setIsOpen(true);
      }, OPEN_DELAY_MS);
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      clearTimeout(timerRef.current);
      if (isOpen && !isPinned) schedule(() => setIsOpen(false), CLOSE_DELAY_MS);
    },
  };

  function keepFocusUnlessPinned(event: Event) {
    if (!isPinned) event.preventDefault();
  }

  return {
    popoverProps: {
      open: isOpen,
      onOpenChange: (open: boolean) => {
        clearTimeout(timerRef.current);
        if (open) setIsPinned(true);
        setIsOpen(open);
      },
    },
    triggerProps: {
      ...hoverProps,
      ref: triggerRef,
      onClick: (event: React.MouseEvent) => {
        if (!isOpen || isPinned) return;
        // Already open under the mouse: the press keeps it instead of closing it.
        event.preventDefault();
        clearTimeout(timerRef.current);
        setIsPinned(true);
        contentRef.current?.focus();
      },
    },
    contentProps: {
      ...hoverProps,
      ref: contentRef,
      onOpenAutoFocus: keepFocusUnlessPinned,
      onCloseAutoFocus: keepFocusUnlessPinned,
      // The press that pins the popover lands outside of it, after which Radix
      // would not give the focus back to the button.
      onInteractOutside: (event: Event) => {
        if (triggerRef.current?.contains(event.target as Node | null)) {
          event.preventDefault();
        }
      },
    },
  };
}

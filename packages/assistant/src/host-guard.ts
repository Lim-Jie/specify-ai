// The same protection `@fasterfixes/widget` gives its own host, which it does
// not export.

function stripBlockingAttributes(host: HTMLElement) {
  if (host.hasAttribute("inert")) host.removeAttribute("inert");
  if (host.getAttribute("aria-hidden") === "true") {
    host.removeAttribute("aria-hidden");
  }
}

/**
 * Keeps the assistant usable while the page has a modal dialog open that traps
 * focus or closes on an outside press. Returns the teardown.
 *
 * Nothing inside the host can listen for `focusin`, `pointerdown` or
 * `mousedown`: they are stopped before they reach it.
 */
export function guardHost(host: HTMLElement): () => void {
  const listening = new AbortController();
  const options = { capture: true, signal: listening.signal };

  for (const type of ["focusin", "pointerdown", "mousedown"]) {
    window.addEventListener(
      type,
      (event) => {
        if (event.target === host) event.stopPropagation();
      },
      options,
    );
  }
  // A trap reads `relatedTarget` to pull focus back into its dialog.
  window.addEventListener(
    "focusout",
    (event) => {
      if (event.relatedTarget === host) event.stopPropagation();
    },
    options,
  );

  // Modal dialog libraries set these on every sibling of their portal.
  const observer = new MutationObserver(() => stripBlockingAttributes(host));
  observer.observe(host, {
    attributes: true,
    attributeFilter: ["inert", "aria-hidden"],
  });

  return () => {
    listening.abort();
    observer.disconnect();
  };
}

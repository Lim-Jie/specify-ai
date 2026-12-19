/**
 * Short names ("e12") for the elements of the page the assistant reads. An
 * element keeps its name while the page lives, and a name is never given
 * twice, so one from an earlier page is stale rather than another element.
 */
export type ElementRefs = {
  refOf: (element: Element) => string;
  /** Null once the element left the page or the page was replaced. */
  resolve: (ref: string) => Element | null;
  /** Another page has loaded. */
  reset: () => void;
};

export function createElementRefs(): ElementRefs {
  let count = 0;
  let byElement = new WeakMap<Element, string>();
  const byRef = new Map<string, WeakRef<Element>>();

  return {
    refOf(element) {
      const known = byElement.get(element);
      if (known) return known;
      count += 1;
      const ref = `e${count}`;
      byElement.set(element, ref);
      byRef.set(ref, new WeakRef(element));
      return ref;
    },
    resolve(ref) {
      const element = byRef.get(ref)?.deref();
      // An unloaded page keeps its elements connected, but has no window.
      return element?.isConnected && element.ownerDocument.defaultView
        ? element
        : null;
    },
    reset() {
      byElement = new WeakMap();
      byRef.clear();
    },
  };
}

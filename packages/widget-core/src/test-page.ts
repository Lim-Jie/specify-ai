import { vi } from "vitest";

/** What our code reads of the page at `href`, where a test runs without one. */
export function stubPage(href = "https://shop.example/cart", parts = {}) {
  vi.stubGlobal("window", {
    location: { href },
    history: { pushState: vi.fn(), replaceState: vi.fn() },
    performance: {},
    ...parts,
  });
}

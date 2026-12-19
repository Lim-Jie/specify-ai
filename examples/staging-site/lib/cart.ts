"use client";

import { useSyncExternalStore } from "react";

import { isGlazeId, type GlazeId } from "./glazes";
import { findProduct, type Product } from "./products";

const STORAGE_KEY = "tanah-cart";

type StoredLine = { slug: string; glaze: GlazeId; quantity: number };

export type CartLine = {
  product: Product;
  glaze: GlazeId;
  quantity: number;
  stock: number;
};

const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedLines: CartLine[] = EMPTY;

function parse(raw: string | null): CartLine[] {
  if (!raw) return EMPTY;
  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (!Array.isArray(stored)) return EMPTY;

  return (stored as Partial<StoredLine>[]).flatMap((line) => {
    const product = findProduct(String(line?.slug));
    if (!product || !isGlazeId(line.glaze)) return [];
    const stock = product.stock[line.glaze] ?? 0;
    const quantity = Math.min(Math.floor(Number(line.quantity)), stock);
    return quantity > 0
      ? [{ product, glaze: line.glaze, quantity, stock }]
      : [];
  });
}

// The snapshot must keep its identity while the stored text is unchanged.
function getLines() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedLines = parse(raw);
  }
  return cachedLines;
}

function save(lines: CartLine[]) {
  const stored: StoredLine[] = lines.map(({ product, glaze, quantity }) => ({
    slug: product.slug,
    glaze,
    quantity,
  }));
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Null until the browser has read its own storage. */
export function useCart(): CartLine[] | null {
  return useSyncExternalStore(subscribe, getLines, () => null);
}

/** Returns how many of the piece the cart now holds. */
export function addToCart(slug: string, glaze: GlazeId, quantity: number) {
  const lines = getLines();
  const existing = lines.find(
    (line) => line.product.slug === slug && line.glaze === glaze,
  );
  if (existing) {
    return setQuantity(slug, glaze, existing.quantity + quantity);
  }
  const product = findProduct(slug);
  const stock = product?.stock[glaze] ?? 0;
  if (!product || stock === 0) return 0;
  const added = Math.min(quantity, stock);
  save([...lines, { product, glaze, quantity: added, stock }]);
  return added;
}

export function setQuantity(slug: string, glaze: GlazeId, quantity: number) {
  let result = 0;
  save(
    getLines().flatMap((line) => {
      if (line.product.slug !== slug || line.glaze !== glaze) return [line];
      result = Math.max(0, Math.min(quantity, line.stock));
      return result > 0 ? [{ ...line, quantity: result }] : [];
    }),
  );
  return result;
}

export function clearCart() {
  save([]);
}

export function subtotalOf(lines: CartLine[]) {
  return lines.reduce(
    (sum, line) => sum + line.product.price * line.quantity,
    0,
  );
}

export function countOf(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

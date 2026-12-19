"use client";

import Link from "next/link";

import { countOf, useCart } from "@/lib/cart";

export function CartLink() {
  const lines = useCart();
  const count = lines ? countOf(lines) : 0;
  return <Link href="/cart">Cart{count > 0 && ` (${count})`}</Link>;
}

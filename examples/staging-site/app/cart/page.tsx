import type { Metadata } from "next";

import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  return (
    <div className="page">
      <CartView />
    </div>
  );
}

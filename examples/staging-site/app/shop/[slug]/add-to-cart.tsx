"use client";

import Link from "next/link";
import { useState } from "react";

import { QuantityField } from "@/components/quantity-field";
import { addToCart, useCart } from "@/lib/cart";
import type { GlazeId } from "@/lib/glazes";

const LOW_STOCK = 10;

export function AddToCart({
  slug,
  glaze,
  stock,
}: {
  slug: string;
  glaze: GlazeId;
  stock: number;
}) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const inCart =
    useCart()?.find(
      (line) => line.product.slug === slug && line.glaze === glaze,
    )?.quantity ?? 0;

  if (stock === 0) {
    return (
      <div className="add-to-cart">
        <button type="button" className="button" disabled>
          Sold out
        </button>
        <p className="stock-note">Back with the January firing.</p>
      </div>
    );
  }

  const allInCart = inCart >= stock;

  return (
    <form
      className="add-to-cart"
      onSubmit={(event) => {
        event.preventDefault();
        addToCart(slug, glaze, quantity);
        setAdded(true);
        setQuantity(1);
      }}
    >
      <div className="add-to-cart-row">
        <QuantityField
          label="Quantity"
          value={quantity}
          max={Math.max(1, stock - inCart)}
          onChange={setQuantity}
        />
        <button type="submit" className="button" disabled={allInCart}>
          Add to cart
        </button>
      </div>
      <p className="stock-note" role="status">
        {added ? (
          <>
            Added. <Link href="/cart">View cart</Link>
          </>
        ) : allInCart ? (
          "Every one we have is in your cart."
        ) : stock === 1 ? (
          "One left."
        ) : stock <= LOW_STOCK ? (
          `Only ${stock} left.`
        ) : (
          "In stock. Leaves the studio in 2 working days."
        )}
      </p>
    </form>
  );
}

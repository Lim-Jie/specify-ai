"use client";

import Link from "next/link";

import { QuantityField } from "@/components/quantity-field";
import { Vessel } from "@/components/vessel";
import { setQuantity, subtotalOf, useCart } from "@/lib/cart";
import { FREE_DELIVERY_FROM } from "@/lib/delivery";
import { GLAZES } from "@/lib/glazes";
import { formatSum } from "@/lib/money";

export function CartView() {
  const lines = useCart();

  if (!lines) return <h1>Your cart</h1>;

  if (lines.length === 0) {
    return (
      <div className="empty-state">
        <h1>Your cart is empty</h1>
        <p>The December firing is in the shop now.</p>
        <Link href="/shop" className="button">
          Go to the shop
        </Link>
      </div>
    );
  }

  const subtotal = subtotalOf(lines);
  const toFreeDelivery = FREE_DELIVERY_FROM - subtotal;

  return (
    <>
      <div className="section-heading">
        <h1>Your cart</h1>
        <Link href="/shop">Continue shopping</Link>
      </div>
      <div className="cart">
        <table className="cart-lines">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Quantity</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ product, glaze, quantity, stock }) => (
              <tr key={`${product.slug}-${glaze}`}>
                <td>
                  <div className="cart-product">
                    <div
                      className="tile"
                      style={{ backgroundColor: GLAZES[glaze].tile }}
                    >
                      <Vessel shape={product.shape} glaze={glaze} />
                    </div>
                    <div>
                      <Link href={`/shop/${product.slug}?glaze=${glaze}`}>
                        {product.name}
                      </Link>
                      <p>
                        {GLAZES[glaze].name}, {product.size}
                      </p>
                      {quantity >= stock && (
                        <p className="limit-note">
                          {stock === 1
                            ? "Only one in stock"
                            : `Only ${stock} in stock`}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  <QuantityField
                    label={`Quantity of ${product.name}`}
                    value={quantity}
                    max={stock}
                    onChange={(value) =>
                      setQuantity(product.slug, glaze, value)
                    }
                  />
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setQuantity(product.slug, glaze, 0)}
                  >
                    Remove
                  </button>
                </td>
                <td>{formatSum(product.price * quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="cart-summary" aria-label="Order summary">
          <p className="summary-total">
            <span>Subtotal</span>
            <span>{formatSum(subtotal)}</span>
          </p>
          <p className="summary-note">
            {toFreeDelivery > 0
              ? `${formatSum(toFreeDelivery)} more for free delivery in the Klang Valley.`
              : "Delivery in the Klang Valley is free on this order."}
          </p>
          <Link href="/checkout" className="button">
            Check out
          </Link>
          <p className="summary-note">
            Delivery is added at checkout. Pay by FPX or card.
          </p>
        </section>
      </div>
    </>
  );
}

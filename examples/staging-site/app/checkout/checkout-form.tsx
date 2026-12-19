"use client";

import Link from "next/link";
import { useState } from "react";

import { Vessel } from "@/components/vessel";
import { clearCart, subtotalOf, useCart } from "@/lib/cart";
import { DELIVERY_OPTIONS, deliveryFee, type DeliveryId } from "@/lib/delivery";
import { GLAZES } from "@/lib/glazes";
import { formatSum } from "@/lib/money";

const PAYMENT_OPTIONS = [
  { id: "fpx", name: "FPX online banking" },
  { id: "card", name: "Visa or Mastercard" },
  { id: "studio", name: "Cash or DuitNow at the studio", collectOnly: true },
];

export function CheckoutForm() {
  const lines = useCart();
  const [delivery, setDelivery] = useState<DeliveryId>("klang-valley");
  const [orderedBy, setOrderedBy] = useState<string | null>(null);

  if (orderedBy !== null) {
    return (
      <div className="empty-state" role="status">
        <h1>Thank you, {orderedBy}</h1>
        <p>
          This is a test copy of the shop, so nothing was charged and nothing
          will be sent.
        </p>
        <Link href="/shop" className="button">
          Back to the shop
        </Link>
      </div>
    );
  }

  if (!lines) return <h1>Checkout</h1>;

  if (lines.length === 0) {
    return (
      <div className="empty-state">
        <h1>There is nothing to check out</h1>
        <p>Your cart is empty.</p>
        <Link href="/shop" className="button">
          Go to the shop
        </Link>
      </div>
    );
  }

  const subtotal = subtotalOf(lines);
  const fee = deliveryFee(delivery, subtotal);
  const needsAddress = delivery !== "collect";

  return (
    <>
      <div className="section-heading">
        <h1>Checkout</h1>
        <Link href="/cart">Back to cart</Link>
      </div>
      <form
        className="checkout"
        onSubmit={(event) => {
          event.preventDefault();
          const name = new FormData(event.currentTarget).get("name");
          setOrderedBy(String(name).trim().split(" ")[0] || "friend");
          clearCart();
          window.scrollTo(0, 0);
        }}
      >
        <div className="checkout-fields">
          <fieldset>
            <legend>Contact</legend>
            <Field label="Full name" name="name" autoComplete="name" />
            <div className="field-pair">
              <Field
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
              />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" />
            </div>
          </fieldset>

          <fieldset>
            <legend>Delivery</legend>
            <div className="options">
              {DELIVERY_OPTIONS.map((option) => (
                <label key={option.id} className="option">
                  <input
                    type="radio"
                    name="delivery"
                    value={option.id}
                    checked={delivery === option.id}
                    onChange={() => setDelivery(option.id)}
                  />
                  <span className="option-text">
                    {option.name}
                    <small>{option.detail}</small>
                  </span>
                  <span className="option-price">
                    {priceOf(deliveryFee(option.id, subtotal))}
                  </span>
                </label>
              ))}
            </div>
            {needsAddress && (
              <>
                <Field
                  label="Address"
                  name="address"
                  autoComplete="street-address"
                />
                <div className="field-pair">
                  <Field
                    label="Postcode"
                    name="postcode"
                    autoComplete="postal-code"
                    inputMode="numeric"
                    pattern="[0-9]{5}"
                    title="Five digits"
                  />
                  <Field
                    label="Town or city"
                    name="city"
                    autoComplete="address-level2"
                  />
                </div>
              </>
            )}
          </fieldset>

          <fieldset>
            <legend>Payment</legend>
            <div className="options">
              {PAYMENT_OPTIONS.filter(
                (option) => !option.collectOnly || delivery === "collect",
              ).map((option, index) => (
                <label key={option.id} className="option">
                  <input
                    type="radio"
                    name="payment"
                    value={option.id}
                    defaultChecked={index === 0}
                  />
                  <span className="option-text">{option.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <section className="checkout-summary" aria-labelledby="your-order">
          <h2 id="your-order">Your order</h2>
          <ul>
            {lines.map(({ product, glaze, quantity }) => (
              <li key={`${product.slug}-${glaze}`}>
                <div
                  className="tile"
                  style={{ backgroundColor: GLAZES[glaze].tile }}
                >
                  <Vessel shape={product.shape} glaze={glaze} />
                </div>
                <div>
                  {product.name}
                  <small>
                    {GLAZES[glaze].name}, quantity {quantity}
                  </small>
                </div>
                <span>{formatSum(product.price * quantity)}</span>
              </li>
            ))}
          </ul>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{formatSum(subtotal)}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>{priceOf(fee)}</dd>
            </div>
            <div className="summary-total">
              <dt>Total</dt>
              <dd>{formatSum(subtotal + fee)}</dd>
            </div>
          </dl>
          <button type="submit" className="button">
            Place order
          </button>
        </section>
      </form>
    </>
  );
}

function priceOf(fee: number) {
  return fee === 0 ? "Free" : formatSum(fee);
}

function Field({
  label,
  ...input
}: { label: string; name: string } & React.ComponentProps<"input">) {
  return (
    <label className="field">
      <span>{label}</span>
      <input required {...input} />
    </label>
  );
}

import Link from "next/link";

import { GLAZES, type GlazeId } from "@/lib/glazes";
import { formatPrice } from "@/lib/money";
import {
  defaultGlazeOf,
  glazesOf,
  isSoldOut,
  type Product,
} from "@/lib/products";

import { Vessel } from "./vessel";

export function ProductCard({
  product,
  glaze = defaultGlazeOf(product),
}: {
  product: Product;
  glaze?: GlazeId;
}) {
  const soldOut = isSoldOut(product);
  const href =
    glaze === defaultGlazeOf(product)
      ? `/shop/${product.slug}`
      : `/shop/${product.slug}?glaze=${glaze}`;
  const glazeCount = glazesOf(product).length;

  return (
    <article className="product-card">
      <Link href={href}>
        <div className="tile" style={{ backgroundColor: GLAZES[glaze].tile }}>
          <Vessel shape={product.shape} glaze={glaze} />
          {soldOut && <span className="sold-out">Sold out</span>}
        </div>
        <h3>{product.name}</h3>
        <p className="product-card-price">{formatPrice(product.price)}</p>
        <p className="product-card-meta">
          {product.size}, {glazeCount} glazes
        </p>
      </Link>
    </article>
  );
}

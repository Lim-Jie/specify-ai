import type { Metadata } from "next";
import Link from "next/link";

import { ProductCard } from "@/components/product-card";
import { GLAZES, GLAZE_IDS, isGlazeId, type GlazeId } from "@/lib/glazes";
import { PRODUCT_TYPES, PRODUCTS, type ProductType } from "@/lib/products";

export const metadata: Metadata = { title: "Shop" };

function isProductType(value: unknown): value is ProductType {
  return typeof value === "string" && value in PRODUCT_TYPES;
}

function shopHref(type?: ProductType, glaze?: GlazeId) {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (glaze) params.set("glaze", glaze);
  const query = params.toString();
  return query ? `/shop?${query}` : "/shop";
}

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const query = await searchParams;
  const type = isProductType(query.type) ? query.type : undefined;
  const glaze = isGlazeId(query.glaze) ? query.glaze : undefined;

  const products = PRODUCTS.filter(
    (product) =>
      (!type || product.type === type) &&
      (!glaze || product.stock[glaze] !== undefined),
  );

  return (
    <div className="page">
      <h1>{type ? PRODUCT_TYPES[type] : "Shop"}</h1>

      <div className="filters">
        <nav aria-label="Type of piece">
          <ul className="filter-types">
            <li>
              <Link
                href={shopHref(undefined, glaze)}
                aria-current={type ? undefined : "true"}
              >
                Everything
              </Link>
            </li>
            {(Object.keys(PRODUCT_TYPES) as ProductType[]).map((id) => (
              <li key={id}>
                <Link
                  href={shopHref(id, glaze)}
                  aria-current={type === id ? "true" : undefined}
                >
                  {PRODUCT_TYPES[id]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Glaze">
          <ul className="filter-glazes">
            {GLAZE_IDS.map((id) => (
              <li key={id}>
                <Link
                  href={shopHref(type, glaze === id ? undefined : id)}
                  aria-current={glaze === id ? "true" : undefined}
                  title={GLAZES[id].name}
                >
                  <span
                    className="swatch"
                    style={{ backgroundColor: GLAZES[id].body }}
                  />
                  <span className="visually-hidden">{GLAZES[id].name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <p className="result-count" role="status">
        {products.length === 1 ? "1 piece" : `${products.length} pieces`}
        {glaze && ` in ${GLAZES[glaze].name.toLowerCase()}`}
      </p>

      {products.length > 0 ? (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} glaze={glaze} />
          ))}
        </div>
      ) : (
        <p className="nothing-found">
          Nothing in this glaze right now.{" "}
          <Link href={shopHref(type)}>Show every glaze</Link>
        </p>
      )}
    </div>
  );
}

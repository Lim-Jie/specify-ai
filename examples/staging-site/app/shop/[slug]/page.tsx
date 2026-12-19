import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/product-card";
import { Vessel } from "@/components/vessel";
import { GLAZES, isGlazeId } from "@/lib/glazes";
import { formatPrice } from "@/lib/money";
import {
  defaultGlazeOf,
  findProduct,
  glazesOf,
  PRODUCT_TYPES,
  PRODUCTS,
} from "@/lib/products";

import { AddToCart } from "./add-to-cart";

export async function generateMetadata({
  params,
}: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const product = findProduct((await params).slug);
  return { title: product?.name, description: product?.description };
}

export default async function ProductPage({
  params,
  searchParams,
}: PageProps<"/shop/[slug]">) {
  const product = findProduct((await params).slug);
  if (!product) notFound();

  const { glaze: wanted } = await searchParams;
  const glaze =
    isGlazeId(wanted) && product.stock[wanted] !== undefined
      ? wanted
      : defaultGlazeOf(product);
  const related = PRODUCTS.filter(
    (other) => other.type === product.type && other.slug !== product.slug,
  );

  return (
    <div className="page">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <ol>
          <li>
            <Link href="/shop">Shop</Link>
          </li>
          <li>
            <Link href={`/shop?type=${product.type}`}>
              {PRODUCT_TYPES[product.type]}
            </Link>
          </li>
        </ol>
      </nav>

      <div className="product">
        <div
          className="tile product-image"
          style={{ backgroundColor: GLAZES[glaze].tile }}
        >
          <Vessel
            shape={product.shape}
            glaze={glaze}
            title={`${product.name} in ${GLAZES[glaze].name.toLowerCase()}`}
          />
        </div>

        <div className="product-info">
          <h1>{product.name}</h1>
          <p className="product-price">{formatPrice(product.price)}</p>
          <p className="product-description">{product.description}</p>

          <section aria-labelledby="glaze-heading" className="glaze-choice">
            <h2 id="glaze-heading">
              Glaze: <span>{GLAZES[glaze].name}</span>
            </h2>
            <ul>
              {glazesOf(product).map((id) => (
                <li key={id}>
                  <Link
                    href={`/shop/${product.slug}?glaze=${id}`}
                    replace
                    scroll={false}
                    aria-current={id === glaze ? "true" : undefined}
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
            <p>{GLAZES[glaze].note}</p>
          </section>

          <AddToCart
            key={glaze}
            slug={product.slug}
            glaze={glaze}
            stock={product.stock[glaze] ?? 0}
          />

          <section
            aria-labelledby="details-heading"
            className="product-details"
          >
            <h2 id="details-heading">Size</h2>
            <dl>
              {product.details.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <h2>Care</h2>
            <p>{product.care}</p>
            <p>
              Made by hand, so yours will differ a little from the one shown.
            </p>
          </section>
        </div>
      </div>

      <section aria-labelledby="related" className="related">
        <h2 id="related">More {PRODUCT_TYPES[product.type].toLowerCase()}</h2>
        <div className="product-grid product-grid-three">
          {related.map((other) => (
            <ProductCard key={other.slug} product={other} />
          ))}
        </div>
      </section>
    </div>
  );
}

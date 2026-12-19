import Link from "next/link";

import { ProductCard } from "@/components/product-card";
import {
  GlazeTile,
  HeroShelf,
  PieceGroup,
  type ShelfPiece,
} from "@/components/shelf";
import { GLAZES, GLAZE_IDS } from "@/lib/glazes";
import { PRODUCT_TYPES, PRODUCTS, type ProductType } from "@/lib/products";

const GROUPS: { type: ProductType; pieces: ShelfPiece[] }[] = [
  {
    type: "drink",
    pieces: [
      { shape: "teapot", glaze: "charcoal", x: 175 },
      { shape: "cup", glaze: "white", x: 355 },
    ],
  },
  {
    type: "table",
    pieces: [
      { shape: "serving-bowl", glaze: "ocean", x: 150 },
      { shape: "salt-jar", glaze: "ochre", x: 360 },
    ],
  },
  {
    type: "home",
    pieces: [
      { shape: "planter", glaze: "terracotta", x: 120 },
      { shape: "candle-holder", glaze: "celadon", x: 325 },
    ],
  },
];

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Stoneware for every day, made in Shah Alam</h1>
          <Link href="/shop" className="button button-light">
            Shop all pieces
          </Link>
        </div>
        <HeroShelf />
      </section>

      <section className="section" aria-labelledby="firing">
        <div className="section-heading">
          <h2 id="firing">From the December firing</h2>
          <Link href="/shop">See all {PRODUCTS.length} pieces</Link>
        </div>
        <p className="section-intro">
          The kiln opened on 5 December. When a glaze runs out, it comes back
          with the next firing in January.
        </p>
        <div className="product-grid">
          {PRODUCTS.slice(0, 4).map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>

      <section className="groups" aria-label="Shop by use">
        {GROUPS.map(({ type, pieces }) => (
          <Link
            key={type}
            href={`/shop?type=${type}`}
            className={`group group-${type}`}
          >
            <h2>{PRODUCT_TYPES[type]}</h2>
            <PieceGroup pieces={pieces} />
          </Link>
        ))}
      </section>

      <section className="section" aria-labelledby="glazes">
        <div className="section-heading">
          <h2 id="glazes">Six glazes, mixed here</h2>
        </div>
        <ul className="glaze-board">
          {GLAZE_IDS.map((id) => (
            <li key={id}>
              <Link href={`/shop?glaze=${id}`}>
                <GlazeTile glaze={id} />
                <h3>{GLAZES[id].name}</h3>
                <p>{GLAZES[id].note}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="studio-note">
        <p>
          Four of us throw, trim, glaze and pack everything in one room behind
          the shop. You can watch from the counter on any open day.
        </p>
        <Link href="/about">About the studio</Link>
      </section>
    </>
  );
}

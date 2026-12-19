import Link from "next/link";

import { PRODUCT_TYPES } from "@/lib/products";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <section aria-labelledby="footer-studio">
          <h2 id="footer-studio">Studio and shop</h2>
          <address>
            Lot 14, Jalan Kemuning Lama
            <br />
            40460 Shah Alam, Selangor
          </address>
          <p>Thursday to Sunday, 10 am to 5 pm</p>
        </section>
        <nav aria-labelledby="footer-shop">
          <h2 id="footer-shop">Shop</h2>
          <ul>
            <li>
              <Link href="/shop">Everything</Link>
            </li>
            {Object.entries(PRODUCT_TYPES).map(([id, name]) => (
              <li key={id}>
                <Link href={`/shop?type=${id}`}>{name}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="footer-help">
          <h2 id="footer-help">Help</h2>
          <ul>
            <li>
              <Link href="/about#visit">Visit the studio</Link>
            </li>
            <li>
              <Link href="/about#care">Care</Link>
            </li>
            <li>
              <Link href="/about#delivery">Delivery and breakages</Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="site-footer-end">Tanah Ceramics, Shah Alam</p>
    </footer>
  );
}

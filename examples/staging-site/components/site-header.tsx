import Link from "next/link";

import { CartLink } from "./cart-link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <p className="announcement">
        Free delivery in the Klang Valley on orders over RM 250
      </p>
      <div className="site-header-bar">
        <Link href="/" className="logo" aria-label="Tanah, home">
          TANAH
        </Link>
        <nav aria-label="Main" className="main-nav">
          <ul>
            <li>
              <Link href="/shop">Shop</Link>
            </li>
            <li>
              <Link href="/about">About</Link>
            </li>
            <li>
              <CartLink />
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

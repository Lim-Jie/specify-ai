import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page empty-state">
      <h1>We could not find that page</h1>
      <p>It may have moved, or the piece is no longer made.</p>
      <Link href="/shop" className="button">
        Go to the shop
      </Link>
    </div>
  );
}

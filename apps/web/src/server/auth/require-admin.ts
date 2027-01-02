import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from ".";

/**
 * Sends anyone but an admin to the login. Called by each page and card that
 * reads data on the server, before it reads: Next.js renders a page beside its
 * layout, so a check in the layout alone does not stop what the page sends.
 */
export const requireAdmin = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });

  if (session?.user.role !== "admin") {
    redirect("/login");
  }

  return session;
});

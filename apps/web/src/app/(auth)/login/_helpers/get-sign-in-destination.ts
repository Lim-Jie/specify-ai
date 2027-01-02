import { defaultRedirect } from "@/app/_constants/routes";

/**
 * Where to go after a sign-in. `nextUrl` comes from the address of the page,
 * which anyone can write, so only a page of this dashboard is followed.
 */
export function getSignInDestination(nextUrl: string | null, origin: string) {
  if (nextUrl === null || nextUrl === "") return defaultRedirect;

  if (!URL.canParse(nextUrl, origin)) return defaultRedirect;
  const url = new URL(nextUrl, origin);
  return url.origin === origin ? url.href : defaultRedirect;
}

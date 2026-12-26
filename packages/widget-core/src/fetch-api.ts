/**
 * What a request for something of ours tells about the page: its site alone, as
 * its address may hold a secret, whatever policy the site has. Never
 * `no-referrer`: a GET to the same origin has no `Origin`, so there the API
 * reads the site from `Referer`.
 */
export const REFERRER_POLICY = "strict-origin";

/** `fetch` for the dashboard's API. */
export const fetchApi = (url: string, init: RequestInit) =>
  fetch(url, { ...init, referrerPolicy: REFERRER_POLICY });

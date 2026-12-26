/**
 * What a request for something of ours tells about the page: its site alone, as
 * its address may hold a secret, whatever policy the site has. Never
 * `no-referrer`: the API reads the site from a request of the same origin here.
 */
export const REFERRER_POLICY = "strict-origin";

/** `fetch` for the dashboard's API. */
export const fetchApi = (url: string, init: RequestInit) =>
  fetch(url, { ...init, referrerPolicy: REFERRER_POLICY });

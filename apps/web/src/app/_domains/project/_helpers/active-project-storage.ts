// Each tab keeps its own Project, so two tabs can show two Projects. The cookie
// is shared by all of them and only says which Project a new tab starts on.

const KEY = "active-project-id";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year

type Tab = {
  document: Pick<Document, "cookie">;
  sessionStorage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
};

/** The Project of this tab, or null on the server and before one was chosen. */
export function getActiveProjectId(tab: Tab | null = findTab()): string | null {
  if (!tab) return null;
  return readStored(tab) ?? readCookie(tab);
}

export function setActiveProjectId(projectId: string, tab: Tab = window) {
  try {
    tab.sessionStorage.setItem(KEY, projectId);
  } catch {
    // Storage can be blocked: this tab then follows the cookie
  }
  tab.document.cookie = `${KEY}=${projectId}; path=/; max-age=${MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function clearActiveProjectId(tab: Tab = window) {
  try {
    tab.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was stored either
  }
  tab.document.cookie = `${KEY}=; path=/; max-age=0; SameSite=Lax`;
}

function findTab(): Tab | null {
  return typeof window === "undefined" ? null : window;
}

function readStored(tab: Tab) {
  try {
    return tab.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function readCookie(tab: Tab) {
  const row = tab.document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${KEY}=`));
  return row?.split("=")[1] ?? null;
}

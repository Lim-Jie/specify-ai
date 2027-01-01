import { describe, expect, it } from "vitest";
import {
  clearActiveProjectId,
  getActiveProjectId,
  setActiveProjectId,
} from "./active-project-storage";

/** One browser: its tabs share the cookies, and each has its own storage. */
function openBrowser() {
  const cookies = new Map<string, string>();
  const document = {
    get cookie() {
      return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    },
    set cookie(written: string) {
      const [pair = "", ...attributes] = written.split("; ");
      const [name = "", value = ""] = pair.split("=");
      if (attributes.includes("max-age=0")) cookies.delete(name);
      else cookies.set(name, value);
    },
  };

  const openTab = () => {
    const stored = new Map<string, string>();
    return {
      document,
      sessionStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value),
        removeItem: (key: string) => void stored.delete(key),
      },
    };
  };

  const openTabWithoutStorage = () => ({
    document,
    get sessionStorage(): never {
      throw new Error("Blocked");
    },
  });

  return { openTab, openTabWithoutStorage };
}

describe("active project storage", () => {
  it("has no Project in a browser that never chose one", () => {
    expect(getActiveProjectId(openBrowser().openTab())).toBeNull();
  });

  it("has no Project on the server", () => {
    expect(getActiveProjectId()).toBeNull();
  });

  it("keeps the Project of a tab when another tab changes its own", () => {
    const browser = openBrowser();
    const first = browser.openTab();
    const second = browser.openTab();

    setActiveProjectId("project-a", first);
    setActiveProjectId("project-b", second);

    expect(getActiveProjectId(first)).toBe("project-a");
    expect(getActiveProjectId(second)).toBe("project-b");
  });

  it("starts a new tab on the Project used last", () => {
    const browser = openBrowser();
    setActiveProjectId("project-a", browser.openTab());
    setActiveProjectId("project-b", browser.openTab());

    expect(getActiveProjectId(browser.openTab())).toBe("project-b");
  });

  it("forgets the Project in the tab and for new tabs", () => {
    const browser = openBrowser();
    const tab = browser.openTab();
    setActiveProjectId("project-a", tab);

    clearActiveProjectId(tab);

    expect(getActiveProjectId(tab)).toBeNull();
    expect(getActiveProjectId(browser.openTab())).toBeNull();
  });

  it("falls back to the last Project used when storage is blocked", () => {
    const tab = openBrowser().openTabWithoutStorage();

    setActiveProjectId("project-a", tab);
    expect(getActiveProjectId(tab)).toBe("project-a");

    clearActiveProjectId(tab);
    expect(getActiveProjectId(tab)).toBeNull();
  });
});

import { createButton, createElement, createIcon } from "../dom.js";

const NOTICE_MS = 4000;
const FOLLOWING = "Making a change. You can leave once it is done.";

export type ViewBarActions = {
  onExit: () => void;
  /** Back to what is being changed. */
  onBack: () => void;
};

/** The line over the Spectator view: where it is, and the way out of it. */
export function createViewBar({ onExit, onBack }: ViewBarActions) {
  const summary = createElement("span", {
    className: "view-summary",
    attributes: { role: "status" },
  });
  const back = createButton({ className: "view-button" }, onBack, [
    createIcon("follow", 14),
    createElement("span", { text: "Go to change" }),
  ]);
  back.hidden = true;
  const exit = createButton({ className: "view-button" }, onExit, [
    createIcon("close", 14),
    createElement("span", { text: "Exit" }),
  ]);
  const element = createElement("div", { className: "view-bar" }, [
    createElement("span", { className: "view-title", text: "AI view" }),
    summary,
    back,
    exit,
  ]);
  let path = "";
  let said = "";
  let notice: string | null = null;
  let isFollowing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function render() {
    const shown = notice ?? (isFollowing ? FOLLOWING : said);
    if (summary.textContent !== shown) summary.textContent = shown;
  }

  return {
    element,
    /** Answers whether it is another one. */
    setPath(text: string) {
      if (path === text) return false;
      path = text;
      return true;
    },
    /** What is to be seen on the page. */
    setSummary(text: string) {
      said = text;
      render();
    },
    /** Why a press did nothing, for a moment. */
    notify(text: string) {
      notice = text;
      render();
      clearTimeout(timer);
      timer = setTimeout(() => {
        notice = null;
        render();
      }, NOTICE_MS);
    },
    /** While a change is being made there is no way out. */
    setFollowing(following: boolean) {
      isFollowing = following;
      exit.hidden = following;
      render();
    },
    setAway(away: boolean) {
      back.hidden = !away;
    },
    destroy: () => clearTimeout(timer),
  };
}

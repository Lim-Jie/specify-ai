import { createElement } from "../dom.js";
import { addPath, createSvg } from "../menu-art.js";
import { BALL_PALETTES, createBall } from "./ball.js";
import type { Ball } from "./ball.js";

const MEMBERS = {
  consultant: {
    name: "Consultant",
    role: "Talks with you and writes the comments.",
    palette: BALL_PALETTES.blue,
    eyes: "M5.3 8.6q1.9-1.5 3.8 0M14.9 8.6q1.9-1.5 3.8 0",
    mouth: "M14.3 12.6a2.9 2.9 0 1 0 0 4.4",
  },
  developer: {
    name: "Developer",
    role: "Makes live edits, seen in the AI view.",
    palette: BALL_PALETTES.orange,
    eyes: "M4.9 8.2h0M7.2 8.2h2.1M14.7 8.2h2.1M19.1 8.2h0",
    mouth: "M10.1 12v5.6h1.5a2.8 2.8 0 0 0 0-5.6z",
  },
} as const;

export type CrewMember = keyof typeof MEMBERS;

const MOVE_MS = 560;
const MOVE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
/** The one that comes back has its place again before the next one leaves. */
const NEXT_LEAVES_AFTER_MS = 240;

function createMember(member: CrewMember) {
  const { name, role, palette, eyes, mouth } = MEMBERS[member];
  const ball = createBall({ palette });
  // Who it is while it waits: the face that the dashboard's icon for a user
  // gives this name, which is its eyes over its first letter.
  const marks = createSvg("marks", 24);
  addPath(marks, "eyes", eyes);
  addPath(marks, "mouth", mouth);
  ball.element.append(marks);
  const place = createElement("span", { className: "crew-place" });
  const item = createElement(
    "li",
    {
      className: "crew-member",
      attributes: { tabindex: "0", "aria-label": `${name}. ${role}` },
    },
    [
      place,
      createElement("span", { className: "crew-role" }, [
        createElement("strong", { text: name }),
        createElement("span", { text: role }),
      ]),
    ],
  );
  return { name, ball, place, item };
}

type Member = ReturnType<typeof createMember>;

const isCalm = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Lets every ball be seen to go from where it was to where a change of the page
 * puts it: up, down, or aside for another one.
 */
function createGlide(balls: readonly Ball[]) {
  const running = new Map<Ball, Animation>();

  return (change: () => void) => {
    // Halfway through a move, this is where it is by now.
    const starts = balls.map(({ element }) => element.getBoundingClientRect());
    change();
    for (const move of running.values()) move.cancel();
    running.clear();
    if (isCalm()) return;
    balls.forEach((ball, index) => {
      const from = starts[index];
      const { element } = ball;
      const to = element.getBoundingClientRect();
      if (!from?.width || !to.width) return;
      const x = from.left + from.width / 2 - (to.left + to.width / 2);
      const y = from.top + from.height / 2 - (to.top + to.height / 2);
      if (Math.hypot(x, y) < 1) return;
      // Not the width on the screen, which the voice changes.
      const size = from.width / element.offsetWidth;
      const move = element.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(${size})` },
          { transform: "none" },
        ],
        { duration: MOVE_MS, easing: MOVE_EASING },
      );
      running.set(ball, move);
    });
  };
}

/**
 * Who there is: a ball each. They wait in a column without their colour, and
 * the one at work comes down to be the assistant's face, while the column closes
 * over its place. That is the Consultant whenever nobody else works, as it is the
 * one who listens.
 */
export function createCrew() {
  const members = {
    consultant: createMember("consultant"),
    developer: createMember("developer"),
  };
  const all = Object.values(members);
  const element = createElement(
    "ul",
    { className: "crew", attributes: { "aria-label": "Who is waiting" } },
    all.map(({ item }) => item),
  );
  const glide = createGlide(all.map(({ ball }) => ball));
  let stage: Element | null = null;
  let active: CrewMember = "consultant";
  let leaving: ReturnType<typeof setTimeout> | undefined;

  function rest({ ball, place, item }: Member) {
    ball.setAwake(false);
    ball.element.style.transform = "";
    item.hidden = false;
    if (ball.element.parentElement !== place) place.append(ball.element);
  }

  function work({ ball, item }: Member) {
    stage?.append(ball.element);
    item.hidden = true;
    ball.setAwake(true);
  }

  for (const member of all) rest(member);

  return {
    element,
    get activeName() {
      return members[active].name;
    },
    /** Where the one at work stands: in the panel, or on its button. */
    setStage(next: Element) {
      clearTimeout(leaving);
      stage = next;
      all.forEach(rest);
      work(members[active]);
    },
    setActive(next: CrewMember) {
      if (next === active) return;
      active = next;
      clearTimeout(leaving);
      if (!stage) return;
      const isSeen = element.getBoundingClientRect().width > 0;
      if (!isSeen || isCalm()) {
        all.forEach(rest);
        work(members[next]);
        return;
      }
      glide(() => all.forEach(rest));
      leaving = setTimeout(
        () => glide(() => work(members[next])),
        NEXT_LEAVES_AFTER_MS,
      );
    },
    setLevel: (level: Parameters<Ball["setLevel"]>[0]) =>
      members[active].ball.setLevel(level),
    destroy() {
      clearTimeout(leaving);
      for (const { ball } of all) ball.destroy();
    },
  };
}

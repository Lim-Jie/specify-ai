import { createElement } from "../dom.js";
import { BALL_PALETTES, createBall } from "./ball.js";
import type { Ball } from "./ball.js";

const MEMBERS = {
  consultant: {
    name: "Consultant",
    role: "Talks with you and writes the comments.",
    palette: BALL_PALETTES.blue,
  },
  developer: {
    name: "Developer",
    role: "Makes live edits, seen in the AI view.",
    palette: BALL_PALETTES.orange,
  },
} as const;

export type CrewMember = keyof typeof MEMBERS;

const MOVE_MS = 520;
const MOVE_EASING = "cubic-bezier(0.3, 1.25, 0.4, 1)";

function createMember(member: CrewMember) {
  const { name, role, palette } = MEMBERS[member];
  const ball = createBall({ palette });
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

/** Puts the ball in another place, and lets it be seen to go there. */
function move({ element }: Ball, place: Element) {
  const from = element.getBoundingClientRect();
  place.append(element);
  const to = element.getBoundingClientRect();
  const isSeen = from.width > 0 && to.width > 0;
  const isCalm =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!isSeen || isCalm) return;
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  element.animate(
    [
      {
        transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})`,
      },
      { transform: "none" },
    ],
    { duration: MOVE_MS, easing: MOVE_EASING },
  );
}

/**
 * Who there is: a ball each. They wait in a row without their colour, and the
 * one at work comes down to be the assistant's face. That is the Consultant
 * whenever nobody else works, as it is the one who listens.
 */
export function createCrew() {
  const members = {
    consultant: createMember("consultant"),
    developer: createMember("developer"),
  };
  const all = Object.values(members);
  const element = createElement(
    "ul",
    { className: "crew", attributes: { "aria-label": "Who is at work" } },
    all.map(({ item }) => item),
  );
  let stage: Element | null = null;
  let active: CrewMember = "consultant";

  function rest({ ball, place }: (typeof all)[number]) {
    ball.setAwake(false);
    ball.element.style.transform = "";
    move(ball, place);
  }

  for (const member of all) rest(member);

  return {
    element,
    get activeName() {
      return members[active].name;
    },
    /** Where the one at work stands: in the panel, or on its button. */
    setStage(next: Element) {
      stage = next;
      const { ball } = members[active];
      next.append(ball.element);
      ball.setAwake(true);
    },
    setActive(next: CrewMember) {
      if (next === active) return;
      rest(members[active]);
      active = next;
      const { ball } = members[next];
      if (stage) move(ball, stage);
      ball.setAwake(true);
    },
    setLevel: (level: Parameters<Ball["setLevel"]>[0]) =>
      members[active].ball.setLevel(level),
    destroy() {
      for (const { ball } of all) ball.destroy();
    },
  };
}

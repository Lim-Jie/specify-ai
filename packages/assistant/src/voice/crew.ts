import { createElement } from "../dom.js";
import { BALL_PALETTES, createBall } from "./ball.js";

const MEMBERS = {
  consultant: {
    name: "Consultant",
    role: "Talks with you and writes the comments.",
    palette: BALL_PALETTES.blue,
  },
  developer: {
    name: "Developer",
    role: "Makes live edits, seen in the Spectator view.",
    palette: BALL_PALETTES.orange,
  },
} as const;

export type CrewMember = keyof typeof MEMBERS;

const THINKING = { motion: 1, size: 0 };

function createMember({ name, role, palette }: (typeof MEMBERS)[CrewMember]) {
  const ball = createBall({ palette });
  ball.setLevel(THINKING);
  ball.setAwake(false);
  const element = createElement(
    "li",
    {
      className: "crew-member",
      attributes: { tabindex: "0", "aria-label": `${name}. ${role}` },
    },
    [
      ball.element,
      createElement("span", { className: "crew-role" }, [
        createElement("strong", { text: name }),
        createElement("span", { text: role }),
      ]),
    ],
  );
  return {
    element,
    setThinking(thinking: boolean) {
      if (element.hasAttribute("data-thinking") === thinking) return;
      element.toggleAttribute("data-thinking", thinking);
      ball.setAwake(thinking);
    },
    destroy: () => ball.destroy(),
  };
}

/** Who is at work: a ball for each, in its colour while that one is thinking. */
export function createCrew() {
  const members = {
    consultant: createMember(MEMBERS.consultant),
    developer: createMember(MEMBERS.developer),
  };
  const element = createElement(
    "ul",
    { className: "crew", attributes: { "aria-label": "Who is at work" } },
    [members.consultant.element, members.developer.element],
  );
  return {
    element,
    /** The Consultant waits while the Developer works, so it is one at most. */
    setThinking(member: CrewMember | null) {
      members.consultant.setThinking(member === "consultant");
      members.developer.setThinking(member === "developer");
    },
    destroy() {
      members.consultant.destroy();
      members.developer.destroy();
    },
  };
}

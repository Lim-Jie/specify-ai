import type { BrainInput } from "../brain.js";
import type { Tools } from "../page/page-tools.js";
import { z } from "zod";

import { PAGE_TOOL_PREFIX, USE_TOOL } from "./grok-settings.js";

export type Said = BrainInput["history"][number];

/** Each tool written out, so that Grok need not look one up before it acts. */
export function withToolGuide(systemPrompt: string, tools: Tools) {
  const guide = tools.map(({ name, description, inputSchema }) => {
    const schema = z.toJSONSchema(z.object(inputSchema), { io: "input" });
    return `## ${PAGE_TOOL_PREFIX}${name}\n${description}\ntool_input: ${JSON.stringify(schema)}`;
  });
  return `${systemPrompt}

# How to call your tools
\`${USE_TOOL}\` is the only function you have, and every tool runs through it: the name goes in \`tool_name\` and the arguments in \`tool_input\`, as the JSON schema of the tool says. Where these instructions name a tool, such as \`${tools[0]?.name}\`, its \`tool_name\` starts with \`${PAGE_TOOL_PREFIX}\`. These are all of them, so never look one up first, whatever a reminder says.

${guide.join("\n\n")}`;
}

/** For after a call that the program refused, and ended the turn for. */
export const WRONG_TOOL = `Nobody cancelled anything: there is no such tool, so that call did not run. Every \`tool_name\` starts with \`${PAGE_TOOL_PREFIX}\` and is one of those in your instructions. Go on with what you were doing, and don't mention this.`;

/** The first message of a session that others came before. */
export function withHistory(prompt: string, history: Said[]) {
  if (history.length === 0) return prompt;
  const lines = history.map(
    ({ role, text }) => `${role === "user" ? "User" : "You"}: ${text}`,
  );
  return `What was said before, oldest first:\n${lines.join("\n")}\n\nNow:\n${prompt}`;
}

/** The program runs a message that starts with a slash as its own command. */
export function asText(prompt: string) {
  return prompt.trimStart().startsWith("/") ? `The User: ${prompt}` : prompt;
}

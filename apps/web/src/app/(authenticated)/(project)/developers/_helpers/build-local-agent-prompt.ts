import { getSpecifyUrl } from "@/app/_domains/project/_helpers/specify-invite";
import {
  buildSpecifyJavaScriptSnippet,
  buildSpecifyReactSnippet,
  buildSpecifyScriptSnippet,
  SPECIFY_PACKAGE,
} from "@/app/_domains/project/_helpers/specify-snippets";
import { buildSecurityPolicySnippet } from "./build-security-policy-snippet";

type LocalAgentPromptInput = {
  projectName: string;
  /** The Project's public ID, which the site sends. */
  projectId: string;
  /** Where the local dashboard runs. */
  origin: string;
  /** Where browsers reach the local voice server. */
  voiceAddress: string | null;
};

function codeBlock(language: string, code: string) {
  return `\`\`\`${language}\n${code}\n\`\`\``;
}

/**
 * A prompt for a coding agent, working in the site's folder, that adds Specify
 * to a site on localhost as the Local guide does.
 */
export function buildLocalAgentPrompt({
  projectName,
  projectId,
  origin,
  voiceAddress,
}: LocalAgentPromptInput) {
  return [
    `Add Specify to the website in this folder. Specify lets the people who review a site leave feedback on it, by clicking on a page or by talking. Its dashboard runs on this computer at ${origin}, where this site is the project ${projectName}.`,
    "## 1. Check that Specify runs",
    `Fetch ${origin}/specify.js. If nothing answers, stop and ask me to start Specify with \`pnpm dev:all\` in its folder.`,
    "## 2. Check the Claude Code sign-in",
    "The voice assistant runs on this computer's Claude Code sign-in. Run `claude auth status`. If I am not signed in, ask me to run `claude auth login`, which signs in through the browser. Never ask me for a token or a password.",
    "## 3. Add Specify to the site",
    "Load it once, for every page: in the root layout, or where the app starts. Use the package manager the site already uses.",
    `If the site uses React, Next.js included, install \`${SPECIFY_PACKAGE}\` and render the component at the end of the body:`,
    codeBlock("tsx", buildSpecifyReactSnippet(projectId, origin)),
    `If it uses another framework with a bundler, install \`${SPECIFY_PACKAGE}\` and call \`init\` once, when the app starts:`,
    codeBlock("js", buildSpecifyJavaScriptSnippet(projectId, origin)),
    `If it has no bundler, or \`${SPECIFY_PACKAGE}\` cannot be installed, add this tag to the head of every page instead. It needs no install:`,
    codeBlock("html", buildSpecifyScriptSnippet(projectId, origin)),
    "If the site sends a Content-Security-Policy, add these sources to it:",
    codeBlock("text", buildSecurityPolicySnippet(origin, voiceAddress)),
    "Change nothing else: Specify needs no keys or environment variables.",
    "## 4. Tell me how to try it",
    `Start the site if it is not running. Then give me its address with \`?specify\` at the end, such as ${getSpecifyUrl("localhost")}, and tell me to enter a PIN from ${origin}/users there.`,
    `If no button appears, open that address again and check that the widget is on in ${origin}/settings. If there is no Speak with AI, check that the voice assistant is on there. If Specify says the origin is not allowed, open the site on localhost, not on an address such as 192.168.1.20.`,
  ].join("\n\n");
}

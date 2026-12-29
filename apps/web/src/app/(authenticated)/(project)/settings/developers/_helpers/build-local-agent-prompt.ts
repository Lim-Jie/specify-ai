import { SPECIFY_PACKAGE } from "@/app/_domains/project/_helpers/specify-snippets";
import { URL_PARAM_ACCESS } from "@workspace/widget-core";
import { buildSecurityPolicySnippet } from "./build-security-policy-snippet";

// Where `pnpm dev:all` runs the voice agent, whose LiveKit health check answers there.
const LOCAL_VOICE_AGENT = "http://localhost:3102";
// Better Auth's default, which the dashboard keeps.
const DASHBOARD_COOKIE_PREFIX = "better-auth.";
const PROJECT_ID_VARIABLE = "SPECIFY_PROJECT_ID";
const ORIGIN_VARIABLE = "SPECIFY_ORIGIN";

type LocalAgentPromptInput = {
  projectName: string;
  /** The Project's public ID, which the site sends. */
  projectId: string;
  /** Where the local dashboard runs. */
  origin: string;
  /** Where browsers reach the local voice server. */
  voiceAddress: string | null;
  /** The folder Specify runs from, when the dashboard can tell. */
  checkoutPath: string | null;
};

function codeBlock(language: string, code: string) {
  return `\`\`\`${language}\n${code}\n\`\`\``;
}

const REACT_SNIPPET = `import { Specify } from "${SPECIFY_PACKAGE}/react";

const projectId = process.env.${PROJECT_ID_VARIABLE};
const apiOrigin = process.env.${ORIGIN_VARIABLE};

<body>
  {children}
  {projectId && apiOrigin ? (
    <Specify projectId={projectId} apiOrigin={apiOrigin} />
  ) : null}
</body>`;

const VITE_SNIPPET = `import { init } from "${SPECIFY_PACKAGE}";

const projectId = import.meta.env.VITE_${PROJECT_ID_VARIABLE};
const apiOrigin = import.meta.env.VITE_${ORIGIN_VARIABLE};

if (projectId && apiOrigin) init({ projectId, apiOrigin });`;

function buildScriptTag(projectId: string, origin: string) {
  return `<script
  src="${origin}/specify.js"
  data-project-id="${projectId}"
  defer
></script>`;
}

function buildServiceChecks(origin: string, voiceAddress: string | null) {
  const checks = [`- ${origin}/specify.js, the dashboard.`];
  if (voiceAddress) {
    // `ws:` becomes `http:`, and `wss:` becomes `https:`.
    const voiceServer = voiceAddress.replace(/^ws/, "http");
    checks.push(
      `- ${voiceServer}, the voice server, which answers OK. Without it the widget works, but Talk to AI cannot connect. \`pnpm dev:all\` runs it in Docker, so Docker may have stopped.`,
    );
  }
  checks.push(
    `- ${LOCAL_VOICE_AGENT}, the voice agent, which answers OK. Without it Talk to AI connects, but nobody answers. "not connected to livekit" means the voice server is down. "inference process not running" means Specify needs a restart.`,
  );
  return checks.join("\n");
}

/**
 * A prompt for a coding agent, working in the site's folder, that adds Specify
 * to a site on localhost as the Local guide does, and gets the site running
 * to try it.
 */
export function buildLocalAgentPrompt({
  projectName,
  projectId,
  origin,
  voiceAddress,
  checkoutPath,
}: LocalAgentPromptInput) {
  const specifyFolder = checkoutPath
    ? `\`${checkoutPath}\``
    : "the folder where I cloned Specify";
  const whereSpecifyRuns = checkoutPath
    ? `It runs on this computer, from \`${checkoutPath}\`, with its dashboard at ${origin}.`
    : `It runs on this computer, with its dashboard at ${origin}.`;
  const dashboardHost = new URL(origin).host;

  return [
    `Add Specify to the website in this folder. Specify lets the people who review a site leave feedback on it, by clicking on a page or by talking with an AI assistant. ${whereSpecifyRuns}`,
    "## 1. Check that Specify runs",
    `Fetch each of these. If the dashboard does not answer, stop and ask me to start Specify with \`pnpm dev:all\` in ${specifyFolder}. If a voice service does not answer, tell me what that means and go on: the rest of Specify works without it.`,
    buildServiceChecks(origin, voiceAddress),
    "## 2. Check what the voice assistant runs on",
    `The voice assistant runs on this computer's Claude Code sign-in, unless I connected another AI provider on ${origin}/integrations. Run \`claude auth status\`. If I am not signed in, ask me to run \`claude auth login\`, which signs in through the browser, or to connect another provider on that page. To hear me, it also needs a speech-to-text key, which I add there. Never ask me for a token, a key or a password.`,
    "## 3. Ask me before you change anything",
    "Look at the site first. Then ask me both of these at once, and wait for my answers.",
    [
      `1. Is the project ${projectName} (\`${projectId}\`) meant for this site? This prompt holds whichever project the dashboard had selected, which can be the demo shop that comes with Specify. If it is not, stop. Tell me to open ${origin}/settings/developers/local, click Create project under "Create a project or pick one", name it after this site, leave the site address empty, and copy the prompt again from that page. Or, if I would rather you did it, run \`pnpm --filter web create:local-project "<site name>"\` in ${specifyFolder}. It creates the project with the voice assistant on and a user with a PIN, and prints the project ID and the PIN: use that ID from then on. If it lists organizations, ask me which one I sign in to.`,
      `2. Should this change be committed? Name the files it will change: the package manifest, the lockfile, perhaps the workspace config, the root layout and the local env file. If I want to try Specify without it reaching any branch, make the change in a separate git worktree, leave it uncommitted and never push it.`,
    ].join("\n"),
    "## 4. Turn on the voice assistant and add a reviewer",
    `A new project starts with the voice assistant off and no reviewers. If \`create:local-project\` made the project, it did both, so skip this step. Otherwise ask me to do both in the dashboard, with this project selected in the menu at its top:`,
    [
      `- At ${origin}/settings, switch on Voice assistant enabled and click Update.`,
      `- At ${origin}/users, click Add user, enter my name and click Create. The PIN shows on the new user's card.`,
    ].join("\n"),
    "## 5. Add Specify to the site",
    `Load it once, for every page: in the root layout, or where the app starts. Install \`${SPECIFY_PACKAGE}\` with the package manager the site already uses, into the app that owns the root layout. In a monorepo, that is not the workspace root: run, for example, \`pnpm --filter <app> add ${SPECIFY_PACKAGE}\`.`,
    `A new release of \`${SPECIFY_PACKAGE}\` can fall under a minimum release age rule. pnpm may add \`${SPECIFY_PACKAGE}\` to \`minimumReleaseAgeExclude\` in pnpm-workspace.yaml by itself, or stop and ask when \`minimumReleaseAgeStrict\` is on. Expect this, and tell me about the extra file it changed. Exclude \`${SPECIFY_PACKAGE}\` alone: never loosen the rule for every package.`,
    "Never write the project ID or the dashboard's address into the code: every deployed copy of the site would load a widget that points at this computer. Put them in the site's local env file, the one its framework already loads and git ignores, such as `.env.local` beside a Next.js app's next.config:",
    codeBlock(
      "text",
      `${PROJECT_ID_VARIABLE}=${projectId}\n${ORIGIN_VARIABLE}=${origin}`,
    ),
    `Read both in the code, and render nothing when either is missing. A Next.js server layout reads them from \`process.env\` as they are. Code that runs in the browser sees them only under the framework's public prefix, in the env file too: \`NEXT_PUBLIC_${PROJECT_ID_VARIABLE}\` in a Next.js client file, \`VITE_${PROJECT_ID_VARIABLE}\` with Vite, and so on.`,
    `If the site uses React, Next.js included, render the component at the end of the body. \`${SPECIFY_PACKAGE}/react\` already starts with "use client", so a Next.js server root layout renders it as it is, with no wrapper:`,
    codeBlock("tsx", REACT_SNIPPET),
    "If it uses another framework with a bundler, call `init` once, when the app starts. With Vite:",
    codeBlock("js", VITE_SNIPPET),
    `If it has no bundler, or \`${SPECIFY_PACKAGE}\` cannot be installed, add this tag to the head of every page instead. It needs no install, so leave the package manifest and the lockfile alone. Have the site's server print it only when both values are set. On a static site, keep it out of every commit:`,
    codeBlock("html", buildScriptTag(projectId, origin)),
    "If the site sends a Content-Security-Policy, add these sources to it, for local development only. Look for one in the framework config's headers, in middleware, in the server or proxy config, and in meta tags. If you find none, say so.",
    codeBlock("text", buildSecurityPolicySnippet(origin, voiceAddress)),
    "## 6. Get the site running",
    "Follow the repo's own instructions: the README, AGENTS.md or CLAUDE.md, the package scripts and any compose files. They say what the site needs besides itself, such as a database, an API, migrations, or env files copied from samples. Build the workspace packages before the apps that use them.",
    "Check which ports are taken before you start anything, and never stop a process you did not start. If I already run the site, leave my copy alone: start a second copy on free ports, with its env pointed at them. Dev scripts often hard-code the port, so you may need to call the framework's CLI directly.",
    `Browsers keep cookies per host, not per port. A second copy on localhost shares its cookies with the first, and with the dashboard on ${dashboardHost}. If the second copy has its own backend or session store, signing in to one signs me out of the other. Give it the same backend data as the first, or serve it on 127.0.0.1. Check too that the site's session cookie does not clash with the dashboard's, whose names start with \`${DASHBOARD_COOKIE_PREFIX}\`.`,
    "Wait until each process answers. Then tell me the addresses, where the logs are, and anything you could not start.",
    "## 7. Check the install",
    `The widget sends nothing until someone enters a PIN, so check it from here. Send both requests with the headers \`x-api-key: ${projectId}\` and \`Origin: <the site's address>\`:`,
    [
      `- \`GET ${origin}/api/v1/widget/config\` answers 200 with \`"enabled": true\` and \`"voiceEnabled": true\`. \`"enabled": false\` means the widget is off in ${origin}/settings. \`"voiceEnabled": false\` means the voice assistant is off there, or this dashboard has no voice server set up.`,
      `- \`POST ${origin}/api/v1/widget/access\` with no body answers 422 "A PIN is required". That means the project was found, the origin is allowed and the widget is on. It is not a wrong PIN.`,
      "- 401 means a wrong project ID. 403 means the origin is not allowed, or, from the second request, that the widget is off.",
    ].join("\n"),
    "Then open the address you will give me once yourself, in a browser if you have one, and check that the PIN box shows. If you cannot, say so.",
    "## 8. Tell me how to try it",
    `Give me the site's address on the port it really runs on, with \`?${URL_PARAM_ACCESS}\` added. Use a page that loads without a redirect: a site that sends signed-out visitors from / to a sign-in page usually drops \`?${URL_PARAM_ACCESS}\`, and then no PIN box appears. The sign-in page itself works, as in \`http://localhost:<port>/login?${URL_PARAM_ACCESS}\`. Tell me to enter the PIN there: the one \`create:local-project\` printed, or the one on the user's card in ${origin}/users. The browser keeps it for that address, so Specify stays on after I sign in.`,
    "If the site sits behind a sign-in, tell me this too: the assistant works in my own browser and opens the site's pages there, so it sees what my account sees. It has no sign-in of its own, stays on the site, and does not follow links that sign out or delete.",
    "If Specify says the origin is not allowed, open the site on localhost or 127.0.0.1. Any port works there, but an address such as 192.168.1.20 does not.",
  ].join("\n\n");
}

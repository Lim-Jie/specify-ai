import type { TurnFailure } from "./brain.js";
import type { Login } from "./login.js";

type Provider = Login["provider"];
type RunsOn = Pick<Login, "provider" | "kind">;
type Spoken = Partial<Record<TurnFailure, string>>;

const NAMES: Record<Provider, string> = {
  anthropic: "Claude",
  openai: "OpenAI",
  xai: "Grok",
  google: "Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq",
  openrouter: "OpenRouter",
  together: "Together AI",
  fireworks: "Fireworks",
  moonshot: "Moonshot AI",
  zai: "Z.ai",
  custom: "The AI server",
};

const PAGE = "the Integrations page of the Specify dashboard";
const OTHER_PROBLEM = "Something went wrong on my side. Please say that again.";
const NOTHING_TO_RUN_ON = `The assistant has no AI provider it can run on. Please ask the site's owner to check it on ${PAGE}.`;

const SIGN_IN_FAILURES: readonly TurnFailure[] = [
  "authentication_failed",
  "oauth_org_not_allowed",
  "account_on_hold",
  "verification_required",
];

const onSignInFailure = (spoken: string): Spoken =>
  Object.fromEntries(SIGN_IN_FAILURES.map((failure) => [failure, spoken]));

function onAny(provider: Provider): Spoken {
  const name = NAMES[provider];
  const busy = `${name} isn't responding right now. Please try again in a moment.`;
  const model = provider === "custom" ? "model" : `${name} model`;
  return {
    not_connected: NOTHING_TO_RUN_ON,
    overloaded: busy,
    server_error: busy,
    rate_limit: `${name} is getting too many requests right now. Please try again in a moment.`,
    model_not_found: `The ${model} chosen for this project isn't available. Please ask the site's owner to check it in the dashboard.`,
    // The same request would be refused again, and the log says why.
    invalid_request: `${name} refused the request as invalid, so I can't answer. Please tell the site's owner to check the voice agent.`,
    unsafe:
      "I can't run safely right now. Please tell the site's owner to check the voice agent.",
  };
}

// A key is billed per use, and a subscription is its owner's own. The dashboard
// shows the Organization's key, and never the server's.
function onSignIn({ kind, provider }: RunsOn): Spoken {
  if (kind === "plan") return CHATGPT_PLAN;
  if (kind === "local") {
    return PROGRAMS[provider === "xai" ? "xai" : "anthropic"];
  }
  if (kind === "server-key") return SERVER_KEY;
  if (provider === "custom") {
    return onSignInFailure(
      `The AI server did not let me in. Please ask the site's owner to check its key on ${PAGE}.`,
    );
  }
  const name = NAMES[provider];
  const account = provider === "anthropic" ? "Anthropic" : name;
  return {
    ...onSignInFailure(
      `I can't sign in to ${name}. Please ask the site's owner to check the ${name} API key on ${PAGE}.`,
    ),
    billing_error: `The ${account} account behind this site has run out of credit, so I can't answer right now. Please tell the site's owner.`,
  };
}

const SERVER_KEY: Spoken = {
  ...onSignInFailure(
    "I can't sign in to Claude. Please ask the site's owner to check the Claude API key set on the Specify server.",
  ),
  billing_error:
    "The Anthropic account behind this Specify server has run out of credit, so I can't answer right now. Please tell the site's owner.",
};

const CHATGPT_PLAN: Spoken = {
  ...onSignInFailure(
    `ChatGPT is signed out. Please ask the site's owner to sign in to ChatGPT again on ${PAGE}.`,
  ),
  oauth_org_not_allowed: `This ChatGPT plan can't run the assistant. Please ask the site's owner to choose another AI provider on ${PAGE}.`,
  billing_error:
    "The ChatGPT plan has reached its usage limit, so I can't answer right now. Its owner can open Manage usage in the ChatGPT settings, or try again later.",
};

/** The programs that hold a sign-in of their own on this machine. */
const PROGRAMS = {
  anthropic: onProgram("Claude", "claude auth login"),
  xai: {
    ...onProgram("Grok", "grok login"),
    not_connected:
      "The Grok program isn't installed on the computer running Specify. Install it there and run grok login, then try again.",
    unsafe: `This version of the Grok program could not be verified, so I can't run on it. Please use an xAI API key or another AI provider on ${PAGE}.`,
  },
};

function onProgram(name: string, command: string): Spoken {
  const spent = `The ${name} subscription has reached its usage limit, so I can't answer right now. Please try again later.`;
  return {
    ...onSignInFailure(
      `I can't sign in to ${name}. On the computer running Specify, run ${command}, then try again.`,
    ),
    billing_error: spent,
    rate_limit: spent,
  };
}

/** What the User hears, and whoever can do something about it. */
export function spokenFailure(failure: TurnFailure, login: RunsOn | null) {
  if (login === null) return NOTHING_TO_RUN_ON;
  const spoken = { ...onAny(login.provider), ...onSignIn(login) };
  return spoken[failure] ?? OTHER_PROBLEM;
}

import { randomBytes } from "crypto";
import { isReachableByGitHub } from "./is-reachable-by-github";

// GitHub refuses a longer name.
const NAME_MAX_LENGTH = 34;

/**
 * The App a self-hosted server asks GitHub to create. It is private, so only the
 * account that owns it can install it, and it asks for Issues alone.
 */
export function buildGitHubAppManifest(baseUrl: string) {
  const setupUrl = `${baseUrl}/api/github/setup`;

  return {
    name: buildAppName(new URL(baseUrl).hostname),
    url: baseUrl,
    description: "Creates issues from the feedback collected by Specify.",
    public: false,
    redirect_url: `${baseUrl}/api/github/app`,
    callback_urls: [setupUrl],
    setup_url: setupUrl,
    // Off, so the authorization starts here and carries a `state`: GitHub does
    // not promise one when it asks for it during the installation.
    request_oauth_on_install: false,
    default_permissions: { issues: "write", metadata: "read" },
    // GitHub refuses a webhook address it cannot reach.
    ...(isReachableByGitHub(baseUrl) && {
      hook_attributes: { url: `${baseUrl}/api/webhooks/github`, active: true },
      default_events: ["issues"],
    }),
  };
}

// App names are unique across GitHub, hence the random ending.
function buildAppName(hostname: string) {
  const prefix = "Specify ";
  const ending = ` ${randomBytes(2).toString("hex")}`;
  const room = NAME_MAX_LENGTH - prefix.length - ending.length;
  return `${prefix}${hostname.slice(0, room)}${ending}`;
}

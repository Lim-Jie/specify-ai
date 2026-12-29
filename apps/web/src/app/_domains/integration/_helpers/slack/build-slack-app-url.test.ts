import { describe, expect, it } from "vitest";
import {
  buildSlackAppUrl,
  canSeePrivateSlackChannels,
  findMissingSlackScopes,
} from "./build-slack-app-url";

describe("buildSlackAppUrl", () => {
  it("opens Slack's form for a new app with the manifest filled in", () => {
    const url = new URL(buildSlackAppUrl());

    expect(url.origin + url.pathname).toBe("https://api.slack.com/apps");
    expect(url.searchParams.get("new_app")).toBe("1");
    expect(JSON.parse(url.searchParams.get("manifest_json") ?? "")).toEqual({
      display_information: { name: "Specify" },
      features: { bot_user: { display_name: "Specify", always_online: false } },
      oauth_config: {
        scopes: {
          bot: [
            "chat:write",
            "chat:write.public",
            "channels:read",
            "groups:read",
          ],
        },
      },
      settings: { token_rotation_enabled: false },
    });
  });
});

describe("findMissingSlackScopes", () => {
  it("names what a token lacks", () => {
    expect(findMissingSlackScopes("chat:write, channels:read")).toEqual([
      "chat:write.public",
      "groups:read",
    ]);
  });

  it("finds nothing missing in the app of the manifest", () => {
    expect(
      findMissingSlackScopes(
        "chat:write,chat:write.public,channels:read,groups:read,team:read",
      ),
    ).toEqual([]);
  });
});

describe("canSeePrivateSlackChannels", () => {
  it.each([
    [null, false],
    ["chat:write,chat:write.public,channels:read", false],
    ["channels:read,groups:read", true],
  ])("answers for %j", (scope, expected) => {
    expect(canSeePrivateSlackChannels(scope)).toBe(expected);
  });
});

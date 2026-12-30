import { describe, expect, it } from "vitest";
import { findReturnedService } from "./find-returned-service";

describe("findReturnedService", () => {
  it.each([
    [{ error: "jira_no_sites" }, "jira"],
    [{ error: "linear_oauth_access_denied" }, "linear"],
    [{ slack: "connected" }, "slack"],
    [{ trello: "cancelled" }, "trello"],
    [{ github: "expired" }, "github"],
  ])("finds it in %j", (params, service) => {
    expect(findReturnedService(params)).toBe(service);
  });

  it.each([
    {},
    { chatgpt: "welcome" },
    { error: "no_active_org" },
    { error: ["jira_no_sites", "linear_state_mismatch"] },
  ])("finds none in %j", (params) => {
    expect(findReturnedService(params)).toBeNull();
  });
});

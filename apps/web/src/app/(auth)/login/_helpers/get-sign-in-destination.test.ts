import { describe, expect, it } from "vitest";
import { getSignInDestination } from "./get-sign-in-destination";

const ORIGIN = "https://app.test";

describe("getSignInDestination", () => {
  it.each([
    ["/inbox?feedbackId=1#reply", `${ORIGIN}/inbox?feedbackId=1#reply`],
    [`${ORIGIN}/api/github/install`, `${ORIGIN}/api/github/install`],
  ])("opens the page of the dashboard named by %s", (nextUrl, destination) => {
    expect(getSignInDestination(nextUrl, ORIGIN)).toBe(destination);
  });

  it.each([null, ""])(
    "opens the default page when none is named",
    (nextUrl) => {
      expect(getSignInDestination(nextUrl, ORIGIN)).toBe("/account");
    },
  );

  it.each([
    "https://elsewhere.example/sign-in",
    "//elsewhere.example/sign-in",
    "/\\elsewhere.example/sign-in",
    "/\t/elsewhere.example/sign-in",
    "https://app.test.elsewhere.example/",
    "https://app.test@elsewhere.example/",
    "http://app.test/inbox",
    "javascript:alert(1)",
    "https://",
  ])("opens the default page instead of %j", (nextUrl) => {
    expect(getSignInDestination(nextUrl, ORIGIN)).toBe("/account");
  });
});

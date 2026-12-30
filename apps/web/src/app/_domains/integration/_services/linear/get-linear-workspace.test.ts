import {
  ACME_API_KEY,
  createAcmeLinearDouble,
} from "@/app/_domains/integration/_helpers/linear/linear-api-test-double";
import { DomainError } from "@/server/errors/domain-errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getLinearWorkspace } from "./get-linear-workspace";

const linear = createAcmeLinearDouble();
const warn = vi.spyOn(console, "warn").mockReturnValue();

beforeEach(() => {
  vi.stubGlobal("fetch", linear.fetch);
  linear.failWith(null);
  warn.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

/** What the person reads, which must never repeat the key. */
async function readRefusal(apiKey: string) {
  const error = await getLinearWorkspace(apiKey).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(DomainError);
  const { message } = error as DomainError;
  expect(message).not.toContain(apiKey);
  expect(JSON.stringify(warn.mock.calls)).not.toContain(apiKey);
  return message;
}

describe("getLinearWorkspace", () => {
  it("reads whose key it is and which workspace it opens", async () => {
    await expect(getLinearWorkspace(ACME_API_KEY)).resolves.toEqual({
      keyOwnerName: "Priya Raman",
      organization: { id: "linear_org_acme", name: "Acme", urlKey: "acme" },
    });
  });

  it("says that a wrong key is not accepted", async () => {
    await expect(readRefusal("lin_api_test_wrong")).resolves.toBe(
      "Linear does not accept this API key. Check that you copied all of it, or create a new one.",
    );
  });

  it("names the permission a key lacks", async () => {
    linear.keys.set("lin_api_test_blind", {
      ownerName: "Sam",
      permissions: ["createIssues"],
    });

    await expect(readRefusal("lin_api_test_blind")).resolves.toMatch(
      /Read permission/,
    );
  });

  it("asks for patience when Linear limits the account", async () => {
    linear.failWith({ retryAfterSeconds: 60 });

    await expect(readRefusal(ACME_API_KEY)).resolves.toMatch(
      /Try again in a few minutes/,
    );
  });

  it("does not blame the key when Linear cannot be reached", async () => {
    linear.failWith("unreachable");

    await expect(readRefusal(ACME_API_KEY)).resolves.toMatch(
      /Linear did not answer/,
    );
  });

  // The SDK files a 4xx without Linear's own errors as a refused sign-in.
  it("does not blame the key for the page of a proxy", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("<h1>Blocked</h1>", { status: 407 })),
    );

    await expect(readRefusal(ACME_API_KEY)).resolves.toMatch(
      /Linear did not answer/,
    );
  });
});

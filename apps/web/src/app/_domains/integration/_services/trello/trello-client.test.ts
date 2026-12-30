import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createFakeTrello,
  FAKE_API_KEY,
  FAKE_BEARER_TOKEN,
  FAKE_TOKEN,
} from "./_fake-trello";
import { getAuthorizedMember } from "./trello-client";

describe("the Trello client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    { case: "an OAuth access token", access: FAKE_BEARER_TOKEN },
    {
      case: "an API key and its token",
      access: { apiKey: FAKE_API_KEY, token: FAKE_TOKEN },
    },
  ])("authorizes a request with $case", async ({ access }) => {
    const trello = createFakeTrello();
    vi.stubGlobal("fetch", trello.fetch);

    await expect(getAuthorizedMember(access)).resolves.toMatchObject({
      fullName: trello.member.fullName,
    });
  });

  it("sends no value that could end the quotes of the header", async () => {
    const fetchDouble = vi.fn();
    vi.stubGlobal("fetch", fetchDouble);

    await expect(
      getAuthorizedMember({ apiKey: FAKE_API_KEY, token: 'a", b="c' }),
    ).rejects.toThrow("letters and digits only");
    expect(fetchDouble).not.toHaveBeenCalled();
  });
});

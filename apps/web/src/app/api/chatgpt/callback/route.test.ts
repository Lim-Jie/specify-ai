import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.hoisted(() => vi.fn());
const completeChatGptSignIn = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth", () => ({ auth: { api: { getSession } } }));
vi.mock(
  "@/app/_domains/voice/_services/chatgpt/complete-chatgpt-sign-in",
  () => ({ completeChatGptSignIn }),
);

const { GET } = await import("./route");

const visit = (search: string, host = "localhost:3100") =>
  GET(
    new Request(`http://${host}/api/chatgpt/callback${search}`, {
      headers: { host },
    }),
  );

beforeEach(() => {
  vi.stubEnv("BASE_URL", "http://localhost:3100");
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "false");
  getSession.mockResolvedValue({ user: { id: "user_1" } });
  completeChatGptSignIn.mockResolvedValue({
    outcome: "welcome",
    returnTo: "/console?tab=1",
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("GET /api/chatgpt/callback", () => {
  it("goes on to the name of the dashboard, where its session is", async () => {
    const response = await visit("?code=a&state=b", "127.0.0.1:3100");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3100/api/chatgpt/callback?code=a&state=b",
    );
    expect(completeChatGptSignIn).not.toHaveBeenCalled();
  });

  it("finishes there, and goes back to where it started", async () => {
    const response = await visit("?code=a&state=b");
    expect(completeChatGptSignIn).toHaveBeenCalledExactlyOnceWith({
      params: new URLSearchParams("code=a&state=b"),
      userId: "user_1",
    });
    expect(response.headers.get("location")).toBe(
      "http://localhost:3100/console?tab=1&chatgpt=welcome",
    );
    // The address holds a code.
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("opens Integrations when it cannot tell where it started", async () => {
    getSession.mockResolvedValue(null);
    completeChatGptSignIn.mockResolvedValue({
      outcome: "expired",
      returnTo: null,
    });
    const response = await visit("?state=b");
    expect(completeChatGptSignIn).toHaveBeenCalledWith(
      expect.objectContaining({ userId: null }),
    );
    expect(response.headers.get("location")).toBe(
      "http://localhost:3100/integrations?chatgpt=expired",
    );
  });

  it("says who it is to the dashboard that asks", async () => {
    const response = await visit("?ping=1", "127.0.0.1:3100");
    expect(await response.json()).toEqual({ service: "specify" });
  });

  it("does not exist on a server", async () => {
    vi.stubEnv("BASE_URL", "https://specify.example.com");
    for (const search of ["?ping=1", "?code=a&state=b"]) {
      expect((await visit(search)).status).toBe(404);
    }
    expect(completeChatGptSignIn).not.toHaveBeenCalled();
  });
});

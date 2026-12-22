import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocalInstance } from "./is-local-instance";

afterEach(() => {
  vi.unstubAllEnvs();
});

function stubInstance({
  baseUrl,
  nodeEnv = "development",
  isCloud = "false",
}: {
  baseUrl: string;
  nodeEnv?: string;
  isCloud?: string;
}) {
  vi.stubEnv("BASE_URL", baseUrl);
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", isCloud);
  vi.stubEnv("VERCEL_ENV", "");
}

describe("isLocalInstance", () => {
  it.each([
    "http://localhost:3100",
    "http://127.0.0.1:3000",
    "http://[::1]:3000",
  ])("is local for a development dashboard on %s", (baseUrl) => {
    stubInstance({ baseUrl });
    expect(isLocalInstance()).toBe(true);
  });

  it("is local when BASE_URL is unset, which means localhost:3000", () => {
    stubInstance({ baseUrl: "" });
    expect(isLocalInstance()).toBe(true);
  });

  it("is not local for a dashboard on a public address", () => {
    stubInstance({ baseUrl: "https://specify.example.com" });
    expect(isLocalInstance()).toBe(false);
  });

  it("is not local for a look-alike host", () => {
    stubInstance({ baseUrl: "https://localhost.example.com" });
    expect(isLocalInstance()).toBe(false);
  });

  it("is not local for a production build, even on localhost", () => {
    stubInstance({ baseUrl: "http://localhost:3000", nodeEnv: "production" });
    expect(isLocalInstance()).toBe(false);
  });

  it("is never local on Cloud", () => {
    stubInstance({ baseUrl: "http://localhost:3000", isCloud: "true" });
    expect(isLocalInstance()).toBe(false);
  });
});

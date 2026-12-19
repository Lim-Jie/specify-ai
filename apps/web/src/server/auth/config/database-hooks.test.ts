import { afterEach, describe, expect, it, vi } from "vitest";

const { findFirst } = vi.hoisted(() => ({ findFirst: vi.fn() }));

vi.mock("@workspace/db", () => ({ prisma: { user: { findFirst } } }));

import { databaseHooks } from "./database-hooks";

const newUser = {
  id: "user-1",
  name: "Ada",
  email: "ada@example.com",
  emailVerified: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  // Set by the admin plugin, whose hook runs first.
  role: "user",
};

const signUp = () => databaseHooks.user?.create?.before?.(newUser, null);

describe("the sign-up hook", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("makes the first account of a self-hosted instance its admin", async () => {
    findFirst.mockResolvedValue(null);
    expect(await signUp()).toEqual({ data: { ...newUser, role: "admin" } });
  });

  it("leaves every later account alone", async () => {
    findFirst.mockResolvedValue({ id: "user-0" });
    expect(await signUp()).toBeUndefined();
  });

  it("never does so on the cloud instance", async () => {
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    findFirst.mockResolvedValue(null);
    expect(await signUp()).toBeUndefined();
  });
});

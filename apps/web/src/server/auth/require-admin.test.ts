import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
vi.mock("@/server/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
}));

const { requireAdmin } = await import("./require-admin");

describe("requireAdmin", () => {
  beforeEach(() => getSession.mockReset());

  it.each([
    ["nobody is signed in", null],
    ["the User is no admin", { user: { id: "user_1", role: "user" } }],
  ])("sends the visitor to the login when %s", async (_name, session) => {
    getSession.mockResolvedValue(session);

    await expect(requireAdmin()).rejects.toThrow("redirect to /login");
  });

  it("returns the session of an admin", async () => {
    const session = { user: { id: "user_1", role: "admin" } };
    getSession.mockResolvedValue(session);

    await expect(requireAdmin()).resolves.toEqual(session);
  });
});

const ADMIN_FOLDER = join(import.meta.dirname, "../../app/admin");

/** Whether a component reads on the server without checking for an admin first. */
function readsUnchecked(source: string) {
  if (/^["']use client["']/m.test(source)) return false;
  const runtimeSource = source.replace(/^import type [^;]*;/gm, "");
  return (
    runtimeSource.includes("/_services/") &&
    !source.includes("await requireAdmin()")
  );
}

describe("the pages and cards of the admin area", () => {
  const components = readdirSync(ADMIN_FOLDER, {
    recursive: true,
    encoding: "utf8",
  })
    .filter((path) => path.endsWith(".tsx"))
    .map((path) => ({
      path,
      source: readFileSync(join(ADMIN_FOLDER, path), "utf8"),
    }));

  it("check for an admin themselves wherever they read data", () => {
    const unchecked = components.filter(({ source }) => readsUnchecked(source));

    expect(components.length).toBeGreaterThan(0);
    expect(unchecked.map(({ path }) => path)).toEqual([]);
  });

  it("are told apart by what they import and call", () => {
    const read = 'import { getUser } from "../_services/get-user";\n';

    expect(readsUnchecked(read)).toBe(true);
    expect(readsUnchecked(`${read}await requireAdmin();`)).toBe(false);
    expect(readsUnchecked(`"use client";\n${read}`)).toBe(false);
    expect(readsUnchecked(read.replace("import", "import type"))).toBe(false);
  });
});

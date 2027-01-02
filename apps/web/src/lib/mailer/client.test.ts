import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  // The module keeps the mailer it built.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function canSendEmailWith(env: Record<string, string | undefined>) {
  for (const key of [
    "MAILER_PROVIDER",
    "RESEND_API_KEY",
    "PLUNK_SECRET_KEY",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASSWORD",
  ]) {
    vi.stubEnv(key, env[key]);
  }
  const { canSendEmail } = await import("./client");
  return canSendEmail();
}

it.each([
  ["no provider and no key", {}],
  ["an empty Resend key", { RESEND_API_KEY: "" }],
  ["Plunk without its key", { MAILER_PROVIDER: "plunk" }],
  ["SMTP without a host", { MAILER_PROVIDER: "smtp" }],
])("cannot send email with %s", async (_case, env) => {
  await expect(canSendEmailWith(env)).resolves.toBe(false);
});

it.each([
  ["Resend", { RESEND_API_KEY: "re_test" }],
  ["Plunk", { MAILER_PROVIDER: "plunk", PLUNK_SECRET_KEY: "sk_test" }],
  ["SMTP", { MAILER_PROVIDER: "smtp", SMTP_HOST: "mail.example.com" }],
])("can send email with %s set up", async (_case, env) => {
  await expect(canSendEmailWith(env)).resolves.toBe(true);
});

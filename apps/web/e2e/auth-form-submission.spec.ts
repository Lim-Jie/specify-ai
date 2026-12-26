import { expect, test } from "@playwright/test";

const EMAIL = "reviewer@example.com";
const PASSWORD = "Only-for-the-body-1";

const AUTH_FORMS = [
  {
    path: "/login",
    fields: { Email: EMAIL, Password: PASSWORD },
    button: "Sign in",
  },
  {
    path: "/signup",
    fields: {
      Email: EMAIL,
      Password: PASSWORD,
      "Confirm password": PASSWORD,
    },
    button: "Sign up",
  },
  {
    path: "/forgot-password",
    fields: { Email: EMAIL },
    button: "Send reset link",
  },
  {
    path: "/reset-password?token=e2e",
    fields: { "New password": PASSWORD, "Confirm password": PASSWORD },
    button: "Reset password",
  },
];

for (const { path, fields, button } of AUTH_FORMS) {
  test(`${path} keeps its fields out of the address while its scripts have not loaded`, async ({
    page,
    baseURL,
  }) => {
    await page.route("**/_next/static/**", (route) =>
      route.request().resourceType() === "script"
        ? route.abort()
        : route.continue(),
    );
    await page.goto(path);
    for (const [label, value] of Object.entries(fields)) {
      await page.getByLabel(label, { exact: true }).fill(value);
    }

    const submission = page.waitForResponse((response) =>
      response.request().isNavigationRequest(),
    );
    await page.getByRole("button", { name: button, exact: true }).click();
    const response = await submission;

    expect(response.request().method()).toBe("POST");
    expect(response.status()).toBe(200);
    await expect(page).toHaveURL(`${baseURL}${path}`);
    // The same form again, not an error page.
    await expect(
      page.getByRole("button", { name: button, exact: true }),
    ).toBeVisible();
  });
}

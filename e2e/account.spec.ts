import { test, expect } from "@playwright/test";

// These tests run signed out, so ignore the saved student session.
test.use({ storageState: { cookies: [], origins: [] } });

// Sign-in and sign-up form behaviour (no real account is created).
test.describe("sign-in and sign-up form", () => {
  test("the login page opens in sign-in mode", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: "Welcome back" }),
    ).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
  });

  test("switching to sign-up shows the name and role fields", async ({
    page,
  }) => {
    await page.goto("/login");
    await page
      .getByRole("button", { name: "New to Kusuka? Create an account" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Create your account" }),
    ).toBeVisible();
    await expect(page.getByLabel("Your name")).toBeVisible();
    // The role is chosen with two toggle buttons under the "I'm here to" text.
    await expect(page.getByText("I'm here to")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Book a braider" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("button", { name: "Offer my braiding" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create account", exact: true }),
    ).toBeVisible();
  });

  test("switching back to sign-in hides the name field", async ({ page }) => {
    await page.goto("/login");
    await page
      .getByRole("button", { name: "New to Kusuka? Create an account" })
      .click();
    await page
      .getByRole("button", { name: "Already have an account? Sign in" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Welcome back" }),
    ).toBeVisible();
    await expect(page.getByLabel("Your name")).toHaveCount(0);
  });

  test("the email and password fields are required", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator("#email")).toHaveJSProperty(
      "validity.valueMissing",
      true,
    );
  });

  test("a wrong password shows an error and stays on the login page", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.locator("#email").fill("nobody-kusuka-test@example.com");
    await page.locator("#password").fill("definitely-wrong-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("signed-out access", () => {
  test("the home page sends a signed-out visitor to login", async ({
    page,
  }) => {
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login/);
  });

  test("the braider dashboard sends a signed-out visitor to login", async ({
    page,
  }) => {
    await page.goto("/braider/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("the my bookings page sends a signed-out visitor to login", async ({
    page,
  }) => {
    await page.goto("/bookings");
    await expect(page).toHaveURL(/\/login/);
  });
});

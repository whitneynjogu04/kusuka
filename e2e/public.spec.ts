import { test, expect } from "@playwright/test";

// These tests need no login, so they don't depend on test passwords.
const BRAIDER_ID = process.env.TEST_BRAIDER_ID ?? "";
const BRAIDER_NAME = process.env.TEST_BRAIDER_NAME ?? "Teyana Williams";
const SERVICE_NAME =
  process.env.TEST_SERVICE_NAME ?? "Knotless box braids (medium)";

test.describe("public pages (no login)", () => {
  test("welcome page offers Get started and Log in", async ({ page }) => {
    await page.goto("/welcome", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("link", { name: "Get started" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Already have an account? Log in" }),
    ).toBeVisible();
  });

  test("braider profile shows the name, services and the price button", async ({
    page,
  }) => {
    test.skip(!BRAIDER_ID, "set TEST_BRAIDER_ID");
    await page.goto(`/braiders/${BRAIDER_ID}`, {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByText(BRAIDER_NAME).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Services" })).toBeVisible();
    // "Price a style" is a link to the quote page.
    await expect(
      page.getByRole("link", { name: "Price a style" }),
    ).toHaveAttribute("href", `/braiders/${BRAIDER_ID}/quote`);
  });

  test("quote page lists an active service", async ({ page }) => {
    test.skip(!BRAIDER_ID, "set TEST_BRAIDER_ID");
    await page.goto(`/braiders/${BRAIDER_ID}/quote`, {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByText(SERVICE_NAME).first()).toBeVisible();
  });

  test("quote page: Select opens the booking form for that service", async ({
    page,
  }) => {
    test.skip(!BRAIDER_ID, "set TEST_BRAIDER_ID");
    await page.goto(`/braiders/${BRAIDER_ID}/quote`, {
      waitUntil: "domcontentloaded",
    });
    // "Select" is a link styled as a button, so match it by role "link", not "button".
    const select = page
      .getByRole("link", { name: "Select", exact: true })
      .first();
    await expect(select).toBeVisible();
    await expect(select).toHaveAttribute(
      "href",
      new RegExp(`/braiders/${BRAIDER_ID}/book\\?service=`),
    );
  });
});

import { test, expect } from "@playwright/test";
import { BRAIDER, BRAIDER_ID, signIn } from "./helpers";

// Braider side: sign-in landing (A3), moving between the braider pages, the braider
// being kept out of client search, their own public profile, and the Reviews tab.
// Uses the braider session saved by auth.setup.ts.
test.skip(!BRAIDER.email, "set TEST_BRAIDER_EMAIL and TEST_BRAIDER_PASSWORD");
test.use({ storageState: "e2e/.auth/braider.json" });

const NAV = ["Home", "Services", "Hours", "Profile"];

function nav(page: import("@playwright/test").Page) {
  return page.getByRole("navigation", { name: "Main" });
}

// Opens the Reviews tab and waits until the reviews have loaded.
async function openReviews(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "reviews", exact: true }).click();
  await expect(
    page.getByText(/^No reviews yet\.$|^Dispute this review$|Dispute sent|kept this review/).first(),
  ).toBeVisible({ timeout: 15_000 });
}

async function openDashboard(page: import("@playwright/test").Page) {
  await page.goto("/braider/dashboard");
  await expect(page.getByRole("heading", { name: /^Hii, (?!…)/ })).toBeVisible({
    timeout: 15_000,
  });
}

test.describe("braider sign-in (A3)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("an onboarded braider lands on the dashboard, not the join form", async ({
    page,
  }) => {
    await signIn(page, BRAIDER, "braider"); // waits for /braider/dashboard
    await expect(page.getByRole("heading", { name: "Join as a braider" })).toHaveCount(0);
  });
});

test.describe("braider navigation", () => {
  test("the dashboard has the braider nav bar with Log out", async ({ page }) => {
    await openDashboard(page);
    for (const label of NAV) {
      await expect(nav(page).getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(nav(page).getByRole("button", { name: "Log out" })).toBeVisible();
    await expect(nav(page).getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  for (const [label, path, heading] of [
    ["Services", "/braider/services", "My service menu"],
    ["Hours", "/braider/hours", "Your hours"],
    ["Profile", "/braider/join", "Edit your profile"],
  ] as const) {
    test(`${label} opens from the nav bar, and Home returns to the dashboard`, async ({
      page,
    }) => {
      await openDashboard(page);
      await nav(page).getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      await expect(nav(page).getByRole("link", { name: label, exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await nav(page).getByRole("link", { name: "Home", exact: true }).click();
      await expect(page).toHaveURL(/\/braider\/dashboard$/);
    });
  }

  test("editing the profile has a back button to the dashboard and no setup steps", async ({
    page,
  }) => {
    await page.goto("/braider/join");
    await expect(page.getByRole("heading", { name: "Edit your profile" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText("1 About")).toHaveCount(0);
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/braider\/dashboard$/);
  });
});

test.describe("braider is kept out of client pages", () => {
  test("search sends a braider to their dashboard", async ({ page }) => {
    await page.goto("/search");
    await expect(page).toHaveURL(/\/braider\/dashboard$/, { timeout: 15_000 });
  });

  test("home sends a braider to their dashboard", async ({ page }) => {
    await page.goto("/home");
    await expect(page).toHaveURL(/\/braider\/dashboard$/, { timeout: 15_000 });
  });
});

test.describe("braider's own public profile", () => {
  test.beforeEach(() => test.skip(!BRAIDER_ID, "set TEST_BRAIDER_ID"));

  test("opens from the dashboard and leads back to it, without the booking button", async ({
    page,
  }) => {
    await openDashboard(page);
    await page.getByRole("link", { name: "View my public profile" }).click();
    await expect(page).toHaveURL(new RegExp(`/braiders/${BRAIDER_ID}$`));
    await expect(page.getByText("This is how clients see your profile.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Price a style" })).toHaveCount(0);
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/braider\/dashboard$/);
  });
});

test.describe("reviews tab", () => {
  test("lists the braider's reviews and explains how to dispute one", async ({ page }) => {
    await openDashboard(page);
    await openReviews(page);
    await expect(page.getByText(/Dispute it and Kusuka will look into it/)).toBeVisible();
    const items = page.locator("main ul > li");
    const n = await items.count();
    if (n === 0) {
      await expect(page.getByText("No reviews yet.")).toBeVisible();
      return;
    }
    // Every review either offers "Dispute this review" or shows the dispute's status.
    for (let i = 0; i < n; i++) {
      await expect(
        items.nth(i).getByText(/Dispute this review|Dispute sent|kept this review/),
      ).toBeVisible();
    }
  });

  test("the dispute form needs a reason before it can be sent", async ({ page }) => {
    await openDashboard(page);
    await openReviews(page);
    const dispute = page.getByRole("button", { name: "Dispute this review" }).first();
    test.skip((await dispute.count()) === 0, "the test braider has no undisputed reviews");
    await dispute.click();
    const send = page.getByRole("button", { name: "Send dispute" });
    await expect(send).toBeDisabled();
    await page.getByLabel("Why should Kusuka look at this review?").fill("too short");
    await expect(send).toBeDisabled();
    // Stop here: sending would create a real dispute row.
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(send).toHaveCount(0);
  });
});

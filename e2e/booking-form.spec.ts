import { test, expect } from "@playwright/test";
import { signIn, STUDENT, BRAIDER_ID, SERVICE_ID } from "./helpers";

// Detailed checks on the "Confirm and pay" form (/braiders/[id]/book).
// These stop before Stripe: they check the form, the price breakdown and the validation.
// They need TEST_BRAIDER_ID and TEST_SERVICE_ID, and a signed-in student.

const BOOK_URL = `/braiders/${BRAIDER_ID}/book?service=${SERVICE_ID}`;
const BOOKING_FEE_CENTS = 400; // lib/format.ts

// "$12" -> 1200, "$12.50" -> 1250
function cents(text: string | null): number {
  const m = (text ?? "").replace(/,/g, "").match(/\$([\d.]+)/);
  return m ? Math.round(Number(m[1]) * 100) : NaN;
}

function priceRow(page: import("@playwright/test").Page, label: string) {
  return page
    .locator("div.rounded-xl div.flex.justify-between", { hasText: label })
    .first()
    .locator("span")
    .nth(1);
}

test.describe("booking form", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !STUDENT.email || !BRAIDER_ID || !SERVICE_ID,
      "set student and braider test env vars",
    );
    await signIn(page, STUDENT);
    await expect(page).toHaveURL(/\/home/);
    await page.goto(BOOK_URL);
    await expect(
      page.getByRole("heading", { name: "Confirm and pay" }),
    ).toBeVisible();
  });

  test("shows the service summary with size, length, hair and duration", async ({
    page,
  }) => {
    const summary = page.locator("div.rounded-xl.border-sand").first();
    await expect(summary.locator("p").first()).not.toHaveText("");
    await expect(
      summary.getByText(/hair provided|bring your own hair/),
    ).toBeVisible();
    await expect(summary.getByText(/\d+(\.\d)? hr|—/)).toBeVisible();
  });

  test("the price breakdown adds up: deposit plus booking fee equals Due now", async ({
    page,
  }) => {
    const deposit = cents(
      await priceRow(page, "Deposit (counts toward price)").textContent(),
    );
    const fee = cents(await priceRow(page, "Kusuka booking fee").textContent());
    const due = cents(await priceRow(page, "Due now").textContent());
    const style = cents(await priceRow(page, "Style price").textContent());
    const later = cents(
      await priceRow(page, "Pay the braider on the day").textContent(),
    );

    expect(fee).toBe(BOOKING_FEE_CENTS);
    expect(due).toBe(deposit + fee);
    expect(later).toBe(style - deposit);
  });

  test("the pay button shows the same amount as Due now", async ({ page }) => {
    const due = await priceRow(page, "Due now").textContent();
    await expect(
      page.getByRole("button", { name: `Pay ${due?.trim()} and book` }),
    ).toBeVisible();
  });

  test("the start time cannot be earlier than 24 hours from now", async ({
    page,
  }) => {
    const min = await page.locator("#start").getAttribute("min");
    expect(min).not.toBeNull();
    const minDate = new Date(min!);
    const hours = (minDate.getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23);
  });

  test("the location offers three choices, and one is selected at a time", async ({
    page,
  }) => {
    const labels = [
      "At the braider's",
      "Braider comes to me",
      "Campus meeting spot",
    ];
    for (const label of labels) {
      await expect(page.getByLabel(label)).toBeVisible();
    }
    await page.getByLabel("Campus meeting spot").check();
    await expect(page.getByLabel("Campus meeting spot")).toBeChecked();
    await expect(page.getByLabel("At the braider's")).not.toBeChecked();
    await expect(page.getByLabel("Braider comes to me")).not.toBeChecked();
  });

  test("the cancellation rule is shown before paying", async ({ page }) => {
    await expect(
      page.getByText(/Free to cancel or reschedule up to 48 hours before/),
    ).toBeVisible();
  });

  test("an empty date is blocked by the form and nothing is sent to Stripe", async ({
    page,
  }) => {
    await page.getByLabel("At the braider's").check();
    await page.getByRole("button", { name: /Pay .* and book/ }).click();
    await expect(page).toHaveURL(
      new RegExp(BOOK_URL.split("?")[0].replace(/\//g, "\\/")),
    );
    await expect(page).not.toHaveURL(/checkout\.stripe\.com/);
    await expect(page.locator("#start")).toHaveJSProperty(
      "validity.valueMissing",
      true,
    );
  });

  test("a date earlier than the minimum is blocked by the form", async ({
    page,
  }) => {
    await page.locator("#start").fill("2001-01-01T10:00");
    await page.getByLabel("At the braider's").check();
    await page.getByRole("button", { name: /Pay .* and book/ }).click();
    await expect(page).not.toHaveURL(/checkout\.stripe\.com/);
    await expect(page.locator("#start")).toHaveJSProperty(
      "validity.rangeUnderflow",
      true,
    );
  });

  test("the Back link returns to the style builder", async ({ page }) => {
    await page.getByRole("link", { name: "Back", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/braiders/${BRAIDER_ID}/quote`));
  });
});

test.describe("booking form with a bad service", () => {
  test("an unknown service shows a clear message and a way back", async ({
    page,
  }) => {
    test.skip(
      !STUDENT.email || !BRAIDER_ID,
      "set student and braider test env vars",
    );
    await signIn(page, STUDENT);
    await expect(page).toHaveURL(/\/home/);
    await page.goto(
      `/braiders/${BRAIDER_ID}/book?service=00000000-0000-0000-0000-000000000000`,
    );
    await expect(
      page.getByText("That service couldn't be found."),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Back to the style builder" }),
    ).toBeVisible();
  });
});

import { test, expect, type Page } from "@playwright/test";
import { signIn, STUDENT } from "./helpers";

// My bookings (/bookings) and one booking's detail page (/bookings/[id]).
// S1 and S2 in TEST-LOG.md. Needs the test student and TEST_BOOKING_ID (a paid booking of theirs).
const BOOKING_ID = process.env.TEST_BOOKING_ID ?? "";

const TABS = ["Upcoming", "Waiting", "Past"];

function tab(page: Page, label: string) {
  return page.getByRole("tab", { name: new RegExp(`^${label} \\(\\d+\\)$`) });
}

function tabCount(text: string | null): number {
  const m = (text ?? "").match(/\((\d+)\)/);
  return m ? Number(m[1]) : NaN;
}

function cards(page: Page) {
  return page.locator("main ul > li");
}

test.beforeEach(async ({ page }) => {
  test.skip(!STUDENT.email, "set TEST_STUDENT_EMAIL and TEST_STUDENT_PASSWORD");
  await signIn(page, STUDENT);
});

test.describe("my bookings (S1)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/bookings");
    await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
    await expect(page.getByText("Loading…")).toHaveCount(0);
  });

  test("shows the Upcoming, Waiting and Past tabs, with Upcoming selected", async ({
    page,
  }) => {
    for (const label of TABS) await expect(tab(page, label)).toBeVisible();
    await expect(tab(page, "Upcoming")).toHaveAttribute("aria-selected", "true");
  });

  test("each tab's count matches the bookings it lists", async ({ page }) => {
    for (const label of TABS) {
      await tab(page, label).click();
      await expect(tab(page, label)).toHaveAttribute("aria-selected", "true");
      const count = tabCount(await tab(page, label).textContent());
      expect(count, `${label} count`).not.toBeNaN();
      await expect(cards(page), `${label} cards`).toHaveCount(count);
    }
  });

  test("an empty tab shows a message instead of a list", async ({ page }) => {
    const empty: Record<string, string> = {
      Upcoming: "Nothing booked yet.",
      Waiting: "No requests waiting on a braider.",
      Past: "No past bookings.",
    };
    for (const label of TABS) {
      await tab(page, label).click();
      if (tabCount(await tab(page, label).textContent()) === 0) {
        await expect(page.getByText(empty[label])).toBeVisible();
      }
    }
  });

  test("unpaid requests are hidden from every tab", async ({ page }) => {
    // Waiting only lists paid requests, so no card anywhere says "Deposit due".
    // A card's status label for an unpaid request would be "Waiting for the braider" under
    // Upcoming or Past, which must never happen.
    for (const label of ["Upcoming", "Past"]) {
      await tab(page, label).click();
      await expect(
        cards(page).getByText("Waiting for the braider", { exact: true }),
      ).toHaveCount(0);
    }
  });

  test("a booking card opens that booking's detail page", async ({ page }) => {
    let opened = false;
    for (const label of TABS) {
      await tab(page, label).click();
      if ((await cards(page).count()) === 0) continue;
      const link = cards(page).first().getByRole("link");
      const href = await link.getAttribute("href");
      expect(href).toMatch(/^\/bookings\/[0-9a-f-]+$/);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.getByText("When", { exact: true })).toBeVisible();
      opened = true;
      break;
    }
    test.skip(!opened, "the test student has no bookings to open");
  });

  test("Back returns to the home page", async ({ page }) => {
    await page.getByRole("link", { name: "Back", exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
  });
});

test.describe("booking detail (S2)", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!BOOKING_ID, "set TEST_BOOKING_ID");
    await page.goto(`/bookings/${BOOKING_ID}`);
  });

  test("shows the booking's details and not the payment error", async ({
    page,
  }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/ with /);
    for (const label of ["When", "Where", "Status", "Deposit", "Booking fee"]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(page.getByText("Payment not completed")).toHaveCount(0);
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  });

  test("the paid deposit is shown as paid", async ({ page }) => {
    const deposit = page.locator("dl > div", { hasText: "Deposit" }).locator("dd");
    await expect(deposit).toHaveText(/^\$[\d.,]+ paid$/);
  });

  test("the booking fee matches the Kusuka fee", async ({ page }) => {
    const fee = page.locator("dl > div", { hasText: "Booking fee" }).locator("dd");
    await expect(fee).toHaveText("$4");
  });

  test("the actions match the booking's status", async ({ page }) => {
    const status = (
      await page.locator("dl > div", { hasText: "Status" }).locator("dd").textContent()
    )?.trim();
    const cancel = page.getByRole("button", { name: "Cancel booking" });
    const calendar = page.getByRole("button", { name: "Add to calendar" });
    if (status === "Confirmed") {
      await expect(cancel).toBeVisible();
      await expect(calendar).toBeVisible();
    } else if (status === "Waiting for the braider") {
      await expect(cancel).toBeVisible();
      await expect(calendar).toHaveCount(0);
    } else {
      // Completed, cancelled or missed bookings can't be cancelled or added to a calendar.
      await expect(cancel).toHaveCount(0);
      await expect(calendar).toHaveCount(0);
    }
  });

  test("All my bookings returns to the list", async ({ page }) => {
    await page.getByRole("link", { name: "All my bookings" }).click();
    await expect(page).toHaveURL(/\/bookings$/);
    await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  });
});

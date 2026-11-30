import { test, expect, type Page } from "@playwright/test";
import { BRAIDER_ID, SERVICE_ID, signIn, STUDENT } from "./helpers";

// Client side: the bottom nav bar on Home, Search and My bookings, and the braider's
// available hours on their profile and on the booking form.

function nav(page: Page) {
  return page.getByRole("navigation", { name: "Main" });
}

test.describe("client nav bar", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!STUDENT.email, "set TEST_STUDENT_EMAIL and TEST_STUDENT_PASSWORD");
    await signIn(page, STUDENT);
  });

  test("Home, Search and Bookings are reachable from each other", async ({ page }) => {
    const pages = [
      { label: "Home", url: /\/home$/, heading: /^Hi, / },
      { label: "Search", url: /\/search$/, heading: "Braiders near campus" },
      { label: "Bookings", url: /\/bookings$/, heading: "My bookings" },
    ];
    for (const from of pages) {
      for (const to of pages) {
        if (from === to) continue;
        await nav(page).getByRole("link", { name: from.label, exact: true }).click();
        await expect(page).toHaveURL(from.url);
        await nav(page).getByRole("link", { name: to.label, exact: true }).click();
        await expect(page).toHaveURL(to.url);
        await expect(page.getByRole("heading", { name: to.heading })).toBeVisible();
        await expect(
          nav(page).getByRole("link", { name: to.label, exact: true }),
        ).toHaveAttribute("aria-current", "page");
      }
    }
  });

  test("the nav bar doesn't cover the last booking card or search result", async ({ page }) => {
    for (const path of ["/search", "/bookings"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const last = page.locator("main ul > li").last();
      if ((await last.count()) === 0) continue;
      await last.scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const card = await last.boundingBox();
      const bar = await nav(page).boundingBox();
      expect(card && bar && card.y + card.height <= bar.y + 1, `${path}: last card hidden`).toBe(true);
    }
  });
});

// Reads the braider's weekly hours straight from Supabase, so the page is checked against
// the database rather than against hours typed into the test.
async function hoursFromDatabase(page: Page) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const res = await page.request.get(
    `${url}/rest/v1/availability?braider_id=eq.${BRAIDER_ID}&select=weekday,start_time,end_time`,
    { headers: { apikey: key } },
  );
  expect(res.ok()).toBe(true);
  return (await res.json()) as { weekday: number; start_time: string; end_time: string }[];
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function label(hhmm: string) {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  const suffix = h >= 12 ? "PM" : "AM";
  return m ? `${hour}:${String(m).padStart(2, "0")} ${suffix}` : `${hour} ${suffix}`;
}

test.describe("braider hours for clients", () => {
  test.beforeEach(() => test.skip(!BRAIDER_ID, "set TEST_BRAIDER_ID"));

  test("the braider's profile shows every day, matching the hours they saved", async ({
    page,
  }) => {
    await page.goto(`/braiders/${BRAIDER_ID}`);
    await expect(page.getByRole("heading", { name: "Hours" })).toBeVisible({ timeout: 15_000 });
    const hours = page.getByLabel("Available hours");
    await expect(hours).toBeVisible();
    await expect(hours.locator("li")).toHaveCount(7);

    const rows = await hoursFromDatabase(page);
    test.skip(!rows, "load .env.local to compare with the database");
    for (let day = 0; day < 7; day++) {
      const row = rows!.find((r) => r.weekday === day);
      const expected = row ? `${label(row.start_time)} – ${label(row.end_time)}` : "Closed";
      await expect(hours.locator("li", { hasText: DAY_NAMES[day] }), DAY_NAMES[day]).toContainText(
        expected,
      );
    }
    await expect(hours.getByText(/New York time/)).toBeVisible();
  });

  test("the booking form shows the hours above the date picker", async ({ page }) => {
    test.skip(!STUDENT.email || !SERVICE_ID, "set student and service test env vars");
    await signIn(page, STUDENT);
    await page.goto(`/braiders/${BRAIDER_ID}/book?service=${SERVICE_ID}`);
    await expect(page.getByRole("heading", { name: "Confirm and pay" })).toBeVisible();
    await expect(page.getByText("When this braider works")).toBeVisible();
    const hours = page.getByLabel("Available hours");
    await expect(hours.locator("li")).toHaveCount(7);
    const hoursBox = await hours.boundingBox();
    const dateBox = await page.locator("#start").boundingBox();
    expect(hoursBox!.y).toBeLessThan(dateBox!.y);
  });
});

import { test, expect } from "@playwright/test";
import { signIn, STUDENT } from "./helpers";

// X1 and X2 in TEST-LOG.md: a signed-in student must not see other people's data
// or the braider-only pages.
// TEST_OTHER_BOOKING_ID is a booking that belongs to a different student.
const OTHER_BOOKING_ID = process.env.TEST_OTHER_BOOKING_ID ?? "";
const OWN_BOOKING_ID = process.env.TEST_BOOKING_ID ?? "";

test.beforeEach(async ({ page }) => {
  test.skip(!STUDENT.email, "set TEST_STUDENT_EMAIL and TEST_STUDENT_PASSWORD");
  await signIn(page, STUDENT);
});

test.describe("another student's booking (X1)", () => {
  test.beforeEach(() => {
    test.skip(!OTHER_BOOKING_ID, "set TEST_OTHER_BOOKING_ID");
  });

  test("the detail page shows none of the booking's details", async ({ page }) => {
    await page.goto(`/bookings/${OTHER_BOOKING_ID}`);
    // Wait for the page to finish loading the booking (it shows an error instead).
    await expect(page.getByText("Loading…")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
    for (const label of ["When", "Where", "Status", "Deposit"]) {
      await expect(page.getByText(label, { exact: true })).toHaveCount(0);
    }
    await expect(page.getByRole("button", { name: "Cancel booking" })).toHaveCount(0);
  });

  test("the database returns nothing for it, even when asked directly", async ({
    page,
  }) => {
    // Skip the page and query Supabase with the student's own session, the way someone
    // using the browser console could. Row-level security must hide the row.
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    test.skip(
      !supabaseUrl || !anonKey,
      "load .env.local too (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY)",
    );

    // The Supabase session lives in sb-*-auth-token cookies (possibly split into .0, .1 ...).
    const parts = (await page.context().cookies())
      .filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map((c) => decodeURIComponent(c.value))
      .join("");
    const json = parts.startsWith("base64-")
      ? Buffer.from(parts.slice(7), "base64url").toString("utf8")
      : parts;
    const token: string = JSON.parse(json).access_token;
    expect(token).toBeTruthy();

    const headers = { apikey: anonKey!, Authorization: `Bearer ${token}` };
    const res = await page.request.get(
      `${supabaseUrl}/rest/v1/bookings?id=eq.${OTHER_BOOKING_ID}&select=id,client_id,status`,
      { headers },
    );
    expect(res.ok()).toBe(true);
    expect(await res.json()).toEqual([]);

    // Sanity check: the same request returns the student's own booking, so the
    // empty result above means "not allowed", not "broken request".
    if (OWN_BOOKING_ID) {
      const own = await page.request.get(
        `${supabaseUrl}/rest/v1/bookings?id=eq.${OWN_BOOKING_ID}&select=id`,
        { headers },
      );
      expect(await own.json()).toHaveLength(1);
    }
  });

  test("the review page doesn't let the student review it", async ({ page }) => {
    await page.goto(`/bookings/${OTHER_BOOKING_ID}/review`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: /submit|post|send/i })).toHaveCount(0);
  });
});

test.describe("braider-only pages (X2)", () => {
  test("the braider dashboard sends a student back to their home page", async ({ page }) => {
    await page.goto("/braider/dashboard");
    await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
    await expect(page.getByRole("tab", { name: /Requests/ })).toHaveCount(0);
  });

  test("the hours page sends a student back to their home page", async ({ page }) => {
    await page.goto("/braider/hours");
    await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  });

  test("the services page sends a student back to their home page", async ({ page }) => {
    await page.goto("/braider/services");
    await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  });
});

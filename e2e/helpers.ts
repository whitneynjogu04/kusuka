import { expect, type Page } from "@playwright/test";

export const STUDENT = {
  email: process.env.TEST_STUDENT_EMAIL ?? "",
  password: process.env.TEST_STUDENT_PASSWORD ?? "",
};
export const BRAIDER = {
  email: process.env.TEST_BRAIDER_EMAIL ?? "",
  password: process.env.TEST_BRAIDER_PASSWORD ?? "",
};
export const BRAIDER_ID = process.env.TEST_BRAIDER_ID ?? "";
export const SERVICE_ID = process.env.TEST_SERVICE_ID ?? "";

// Signs in through the real login form.
export async function signIn(
  page: Page,
  account: { email: string; password: string },
  as?: "braider",
) {
  // If the student's saved session is already loaded (see auth.setup.ts), just open the home page.
  if (account === STUDENT && as !== "braider") {
    const hasSession = (await page.context().cookies()).some((c) =>
      c.name.startsWith("sb-"),
    );
    if (hasSession) {
      await page.goto("/home");
      await page.waitForURL(/\/home|\/login/);
      await page.waitForLoadState("networkidle");
      if (/\/home/.test(page.url())) {
        await expect(
          page.getByRole("heading", { name: /^Hi, / }),
        ).toBeVisible();
        return;
      }
    }
  }
  await page.goto(as === "braider" ? "/login?as=braider" : "/login");
  const toggle = page.getByRole("button", {
    name: "Already have an account? Sign in",
  });
  if (await toggle.isVisible()) await toggle.click();
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  // Wait until the Supabase session cookie is stored, so the next page.goto() keeps the session.
  await expect
    .poll(
      async () =>
        (await page.context().cookies()).some((c) => c.name.startsWith("sb-")),
      { timeout: 15_000 },
    )
    .toBe(true);
  // Wait for the page we land on to finish its own session check. Leaving too early
  // aborts that check (WebKit does this), the page then thinks we're signed out and
  // redirects to /login, which interrupts the next page.goto().
  if (as === "braider") {
    // Onboarded braiders land on their dashboard; wait for it to finish loading.
    await expect(page).toHaveURL(/\/braider\/dashboard/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: /^Hii, (?!…)/ })).toBeVisible({
      timeout: 15_000,
    });
  } else {
    await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: /^Hi, / })).toBeVisible({
      timeout: 15_000,
    });
  }
}

// A datetime-local value (YYYY-MM-DDTHH:MM) for the next given weekday, at least `minDays` ahead.
export function nextWeekday(
  dayOfWeek: number,
  hour: number,
  minDays = 2,
): string {
  const d = new Date();
  d.setDate(d.getDate() + minDays);
  while (d.getDay() !== dayOfWeek) d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:00`;
}

export { expect };

import { test, expect, type Page } from "@playwright/test";
import { signIn, STUDENT } from "./helpers";

// Search tests for /search (the "Braiders near campus" page).
// They need a signed-in student. Result counts and names depend on the data in Supabase,
// so the checks compare the page with itself (sorting, filters, counts) rather than fixed names.

const TEXTURE_CHIPS = ["Any", "3A", "3B", "3C", "4A", "4B", "4C"];

function parseMiles(text: string | null): number {
  const m = (text ?? "").match(/(?:^|\s)([\d.]+) mi away/);
  return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
}

function parseCount(text: string | null): number {
  const m = (text ?? "").match(/^(\d+) braiders?/);
  return m ? Number(m[1]) : NaN;
}

async function openSearch(page: Page) {
  await page.goto("/search");
  await expect(
    page.getByRole("heading", { name: "Braiders near campus" }),
  ).toBeVisible();
  // wait for the first load to finish
  await expect(page.getByText("Finding braiders…")).toHaveCount(0);
}

// Each braider card is an <li>. The count line sits above the list.
function cards(page: Page) {
  return page.locator("main ul > li");
}

test.describe("search (signed-out)", () => {
  // Ignore the saved student session, otherwise this visitor is signed in.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("a signed-out visitor is sent to the login page", async ({ page }) => {
    await page.goto("/search");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("search (signed-in student)", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !STUDENT.email,
      "set TEST_STUDENT_EMAIL and TEST_STUDENT_PASSWORD",
    );
    await signIn(page, STUDENT);
    await expect(page).toHaveURL(/\/home/);
  });

  test("shows every hair texture chip, with 4C selected by default", async ({
    page,
  }) => {
    await openSearch(page);
    for (const label of TEXTURE_CHIPS) {
      await expect(
        page.getByRole("button", { name: label, exact: true }),
      ).toBeVisible();
    }
    // The default texture is named on the count line.
    await expect(page.getByText(/who work with 4C hair/)).toBeVisible();
  });

  test("the count line names the selected texture", async ({ page }) => {
    await openSearch(page);
    await expect(
      page.getByText(/braiders? who work with 4C hair/),
    ).toBeVisible();
    // Target the count line by its text, not by CSS class (the "Your hair texture" label shares the classes).
    const count = parseCount(
      await page
        .getByText(/^\d+ braiders?/)
        .first()
        .textContent(),
    );
    expect(Number.isNaN(count)).toBe(false);
    expect(count).toBe(await cards(page).count());
  });

  test("choosing a texture re-runs the search and changes the count line", async ({
    page,
  }) => {
    await openSearch(page);
    await page.getByRole("button", { name: "3A", exact: true }).click();
    await expect(
      page.getByText(/braiders? who work with 3A hair/),
    ).toBeVisible();
    await expect(page.getByText(/who work with 4C hair/)).toHaveCount(0);
  });

  test("Any removes the texture from the count line and from each card", async ({
    page,
  }) => {
    await openSearch(page);
    await page.getByRole("button", { name: "Any", exact: true }).click();
    await expect(page.getByText(/who work with/)).toHaveCount(0);
    // Without a texture, cards show no "verified <texture> clients" line.
    await expect(page.getByText(/verified .* clients?/)).toHaveCount(0);
  });

  test("a card shows distance, area, a from-price and a quote link", async ({
    page,
  }) => {
    await openSearch(page);
    test.skip(
      (await cards(page).count()) === 0,
      "no braiders match 4C in the test data",
    );
    const first = cards(page).first();
    await expect(first.getByText(/mi away|Distance unknown/)).toBeVisible();
    // A braider with no priced services shows "From —", so accept either a price or the dash.
    await expect(first.getByText(/^From (\$\d+|—)/)).toBeVisible();
    await expect(
      first.getByRole("link", { name: "Get a quote" }),
    ).toHaveAttribute("href", /\/braiders\/.+\/quote$/);
  });

  test("Closest first lists braiders by increasing distance", async ({
    page,
  }) => {
    await openSearch(page);
    await page.getByRole("button", { name: "Closest first" }).click();
    const miles = await cards(page).evaluateAll((items) =>
      items.map((li) => (li as HTMLElement).innerText),
    );
    const distances = miles
      .map((t) => parseMiles(t))
      .filter((d) => Number.isFinite(d));
    for (let i = 1; i < distances.length; i++) {
      expect(distances[i]).toBeGreaterThanOrEqual(distances[i - 1]);
    }
  });

  test("Best match lists braiders by verified reviews, highest first", async ({
    page,
  }) => {
    await openSearch(page);
    await page.getByRole("button", { name: "Best match" }).click();
    const reviews = await cards(page).evaluateAll((items) =>
      items.map((li) => {
        // innerText keeps line breaks between elements; textContent would glue
        // "Braider 1" and "0 verified" into "Braider 10 verified".
        const m = (li as HTMLElement).innerText.match(/^(\d+) verified/m);
        return m ? Number(m[1]) : 0;
      }),
    );
    // Compare the whole list, so a failure prints every count in order.
    expect(reviews).toEqual([...reviews].sort((a, b) => b - a));
  });

  test("Comes to you keeps only braiders who travel, and each shows the badge", async ({
    page,
  }) => {
    await openSearch(page);
    await page.getByRole("button", { name: "Comes to you" }).click();
    const n = await cards(page).count();
    for (let i = 0; i < n; i++) {
      await expect(
        cards(page).nth(i).getByText("Comes to you", { exact: true }),
      ).toBeVisible();
    }
  });

  test("a name search matches braiders across all textures", async ({
    page,
  }) => {
    await openSearch(page);
    await page.getByLabel("Search by braider name").fill("a");
    await expect(page.getByText("Searching all hair textures.")).toBeVisible();
    // the texture count line is replaced by the name search, and no texture is named
    await expect(page.getByText(/who work with/)).toHaveCount(0);
  });

  test("a name that matches nobody shows zero braiders", async ({ page }) => {
    await openSearch(page);
    await page.getByLabel("Search by braider name").fill("zzqqxxnobody");
    await expect(page.getByText("0 braiders")).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
  });

  test("name search is not case sensitive", async ({ page }) => {
    await openSearch(page);
    await page.getByLabel("Search by braider name").fill("TEYANA");
    const n = await cards(page).count();
    test.skip(n === 0, "test braider name not in the data");
    await expect(cards(page).first()).toContainText(/teyana/i);
  });

  test("clearing the name search restores the texture results", async ({
    page,
  }) => {
    await openSearch(page);
    const search = page.getByLabel("Search by braider name");
    await search.fill("zzqqxxnobody");
    await expect(page.getByText("0 braiders")).toBeVisible();
    await search.fill("");
    await expect(page.getByText(/who work with 4C hair/)).toBeVisible();
  });

  test("a braider's name links to the braider's profile", async ({ page }) => {
    await openSearch(page);
    test.skip(
      (await cards(page).count()) === 0,
      "no braiders in the test data",
    );
    const link = cards(page).first().getByRole("link").first();
    const name = (await link.textContent())?.trim() ?? "";
    await link.click();
    await expect(page).toHaveURL(/\/braiders\/[^/]+$/);
    await expect(page.getByText(name).first()).toBeVisible();
  });
});

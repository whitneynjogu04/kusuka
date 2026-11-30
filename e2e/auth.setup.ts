import fs from "node:fs";
import { test, expect } from "@playwright/test";
import { BRAIDER, STUDENT, signIn } from "./helpers";

// Runs once before the signed-in tests. Signs in the test student and saves the session
// to e2e/.auth/student.json, which the other projects reuse instead of signing in per test.
const STORAGE = "e2e/.auth/student.json";

test("sign in the test student once", async ({ page }) => {
  test.skip(!STUDENT.email, "set TEST_STUDENT_EMAIL and TEST_STUDENT_PASSWORD");
  fs.mkdirSync("e2e/.auth", { recursive: true });
  await signIn(page, STUDENT);
  await expect(page).toHaveURL(/\/home/);
  await page.context().storageState({ path: STORAGE });
});

// Same for the test braider, saved to e2e/.auth/braider.json for braider.spec.ts.
test("sign in the test braider once", async ({ page }) => {
  test.skip(!BRAIDER.email, "set TEST_BRAIDER_EMAIL and TEST_BRAIDER_PASSWORD");
  fs.mkdirSync("e2e/.auth", { recursive: true });
  await signIn(page, BRAIDER, "braider");
  await page.context().storageState({ path: "e2e/.auth/braider.json" });
});

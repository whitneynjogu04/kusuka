import { defineConfig, devices } from "@playwright/test";

const STUDENT_SESSION = "e2e/.auth/student.json";

// Run against your local dev server (npm run dev) or a deployed URL via BASE_URL.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Signs in once and saves the session. Desktop waits for it.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "desktop-chrome",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: STUDENT_SESSION },
      testIgnore: /auth\.setup\.ts/,
    },
    {
      // iPhone reuses the same saved session. Signing in through the form in every
      // test hits Supabase's sign-in rate limit ("Request rate limit reached").
      name: "iphone",
      dependencies: ["setup"],
      use: { ...devices["iPhone 13"], storageState: STUDENT_SESSION },
      testIgnore: /auth\.setup\.ts/,
    },
  ],
});

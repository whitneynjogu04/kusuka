# Running the Kusuka tests

These are end-to-end tests (Playwright). They drive the app in a real browser the same way a tester does.

## One-time setup (in your project folder)

1. Copy these files into your project: the `e2e` folder, `playwright.config.ts`, and `TEST-LOG.md`.
2. Install Playwright and its browsers:
   ```bash
   npm install -D @playwright/test
   npx playwright install chromium webkit
   npm pkg set scripts.test:e2e="playwright test"
   ```
3. Copy `.env.test.example` to `.env.test` and fill it in:
   - Create a test student and a test braider through the app.
   - Set the braider's hours in `/braider/hours` (for example Monday 09:00 to 18:00).
   - Copy the braider's ID and one service ID from Supabase.
4. Add `.env.test` to `.gitignore`. Never commit it.

## Running

Start the app in one terminal, then run the tests in another:

```bash
npm run dev
```

```bash
set -a; source .env.local; source .env.test; set +a
npm run test:e2e
```

Open the report with `npx playwright show-report`.

## Notes

- Tests skip (not fail) when their test data isn't set. The list output shows which ones.
- The booking test that reaches Stripe creates one unpaid "requested" booking each run. Delete those rows in Supabase, or they'll accumulate.
- Test cards: 4242 4242 4242 4242 (success), 4000 0000 0000 9995 (declined). Only test mode keys are used.
- The hours tests assume the test braider's hours. If a test fails on a time, check that day in `/braider/hours` first.
- Fill in `TEST-LOG.md` after each run for your regression record.
- `.env.local` is loaded too so the security test can query Supabase directly (it skips otherwise).

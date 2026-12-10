import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { cleanUsers } from "./accountsDb";
import { COLLAB_TEST_URL } from "./collabSettings";

/**
 * What the account browser tests share. The GitHub sign-in cannot be done by a test, so each person is a browser that
 * sends the header `x-test-user` (see src/server/session.ts). That works only on a dev server started by these tests
 * (playwright.config.ts) with the accounts settings in apps/web/.env.local; otherwise the tests skip themselves.
 */
export const USERS = ["e2e-alice", "e2e-bob", "e2e-carol"];

async function accountsAvailable(request: APIRequestContext): Promise<boolean> {
  const answer = await request.get("/api/me", {
    headers: { "x-test-user": "e2e-probe" },
  });
  return answer.status() === 200;
}

export const cleanAccounts = () => cleanUsers([...USERS, "e2e-probe"]);

const opened: BrowserContext[] = [];

/** Call once at the top of a spec file: skips when accounts are off, cleans before and after, closes the browsers. */
export function setUpAccountTests(): void {
  test.beforeEach(async ({ request }) => {
    const available = await accountsAvailable(request);
    // CI sets E2E_REQUIRE_ACCOUNTS: there a broken setup must fail the run, not quietly skip these tests
    if (process.env.E2E_REQUIRE_ACCOUNTS === "1") {
      expect(available, "accounts must be on for this run").toBe(true);
    }
    test.skip(
      !available,
      "accounts are not set up for this dev server (start it with the tests; apps/web/.env.local needs the accounts settings)",
    );
    await cleanAccounts();
  });
  // Playwright runs this after a skipped test too. A skipped test made nothing, and where accounts are off (CI) there is no
  // database to clean: connecting to it would turn the skip into a failure.
  test.afterEach(async ({}, testInfo) => {
    await Promise.all(opened.splice(0).map((context) => context.close()));
    if (testInfo.status !== "skipped") await cleanAccounts();
  });
}

/**
 * A signed-in person: a browser context with its own storage that acts as this user and uses the test collab server.
 * `microphone: true` lets the page use the (fake, see playwright.config.ts) microphone without a permission prompt.
 */
export async function signedIn(
  browser: Browser,
  user: string,
  options: { microphone?: boolean } = {},
): Promise<Page> {
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-test-user": user },
    permissions: options.microphone ? ["microphone"] : [],
  });
  await context.addInitScript((url) => {
    window.localStorage.setItem("sceneroom-collab-server", url);
  }, COLLAB_TEST_URL);
  opened.push(context);
  return context.newPage();
}

/** Someone who is not signed in (no header). */
export async function signedOut(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  opened.push(context);
  return context.newPage();
}

export const summary = (page: Page) =>
  page.evaluate(() => window.__sceneroom!.sceneSummary());
export const status = (page: Page) => page.getByTestId("collab-status");

/**
 * Waits for the online badge to say `text`. Longer than the usual 15 seconds: a freshly opened page has to load the editor
 * first, and CI draws every open 3D view without a graphics card, so with three windows open this can take much longer.
 */
export const expectStatus = (page: Page, text: string) =>
  expect(status(page)).toHaveText(text, { timeout: 45_000 });

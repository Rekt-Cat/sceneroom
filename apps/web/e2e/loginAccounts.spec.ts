import { expect, test } from "@playwright/test";
import { setUpAccountTests, signedIn } from "./accountsSupport";

// Needs accounts and the test sign-in (see accountsSupport.ts); skips itself otherwise.
setUpAccountTests();

test("someone who is signed in is sent on from the login page, and only to our own addresses", async ({
  browser,
}) => {
  const alice = await signedIn(browser, "e2e-alice");

  await alice.goto("/login");
  await expect(alice).toHaveURL("/");

  await alice.goto(`/login?next=${encodeURIComponent("/p/abc")}`);
  await expect(alice).toHaveURL("/p/abc");

  // Not to another site, however the address is written
  for (const next of [
    "//evil.example",
    "https://evil.example",
    "/\\evil.example",
    "/login",
  ]) {
    await alice.goto(`/login?next=${encodeURIComponent(next)}`);
    await expect(alice).toHaveURL("/");
  }
});

test.describe("the front door and the test sign-in", () => {
  test("a person signed in with the test header goes straight to the home screen, even as a first-time visitor", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
      extraHTTPHeaders: { "x-test-user": "e2e-alice" },
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Your projects")).toBeVisible();
    await page.goto("/p/abc?online=account");
    await expect(page).toHaveURL("/p/abc?online=account");
    await context.close();
  });

  test("the choice to continue without an account opens no server data: the routes still answer 401", async ({
    request,
  }) => {
    // The default cookie of the browser tests is on this request (playwright.config.ts)
    for (const address of ["/api/projects", "/api/me"]) {
      const answer = await request.get(address);
      expect(answer.status(), address).toBe(401);
    }
    const token = await request.post("/api/projects/some-project/token");
    expect(token.status()).toBe(401);
  });
});

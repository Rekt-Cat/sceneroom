import { expect, test, type Page } from "@playwright/test";
import { newProject } from "./helpers";

// The login page (src/app/login). Most of it does not depend on accounts: the error sentences and "Continue without an
// account" work either way. The GitHub button is checked only when accounts are set up (apps/web/.env.local has the
// accounts settings); without them the page says so. The real GitHub round trip cannot be done by a test: by hand.

const accountsOn = async (page: Page) =>
  (await page.request.get("/api/auth/get-session")).status() === 200;

test("without accounts the page says sign-in is not set up and offers no GitHub button", async ({
  page,
}) => {
  test.skip(await accountsOn(page), "accounts are set up for this server");
  await page.goto("/login");
  await expect(page.getByTestId("login-not-set-up")).toHaveText(
    /not set up on this server/,
  );
  await expect(page.getByRole("button", { name: /Sign in with/ })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Continue without an account" }),
  ).toBeVisible();
});

test("the GitHub button starts a sign-in that comes back to a safe address", async ({
  page,
}) => {
  test.skip(!(await accountsOn(page)), "accounts are not set up");
  await page.goto(
    `/login?next=${encodeURIComponent("/p/abc?online=account&collab=x")}`,
  );
  await expect(
    page.getByText("Sign in to open this shared project."),
  ).toBeVisible();

  let body: Record<string, unknown> | null = null;
  await page.route("**/api/auth/sign-in/social", (route) => {
    body = route.request().postDataJSON() as Record<string, unknown>;
    return route.continue();
  });
  // Do not leave for the real GitHub: catch the request and look at where it was going
  let githubAddress: URL | null = null;
  await page.route("https://github.com/login/oauth/authorize**", (route) => {
    githubAddress = new URL(route.request().url());
    return route.fulfill({ status: 200, body: "stopped by the test" });
  });
  await page.getByRole("button", { name: "Sign in with GitHub" }).click();
  await expect.poll(() => githubAddress !== null).toBe(true);

  expect(body).toMatchObject({
    provider: "github",
    // Only the checked parts of the address travel on: `collab` is gone
    callbackURL: "/p/abc?online=account",
    errorCallbackURL: `/login?next=${encodeURIComponent("/p/abc?online=account")}&provider=github`,
  });
  expect(githubAddress!.searchParams.get("redirect_uri")).toBe(
    "http://localhost:3000/api/auth/callback/github",
  );
});

test("an error in the address shows our own sentence, never the text that came with it", async ({
  page,
}) => {
  const error = page.getByTestId("login-error");

  await page.goto("/login?error=access_denied");
  await expect(error).toContainText("You cancelled the sign-in");

  // A made-up description must never appear (it could be a link or a phone number someone wants us to show)
  await page.goto(
    "/login?error=access_denied&error_description=Call%20555-0100%20now",
  );
  await expect(error).toContainText("You cancelled the sign-in");
  await expect(page.getByText("555-0100")).toHaveCount(0);

  await page.goto(
    `/login?error=${encodeURIComponent("<b>hello</b> something new")}`,
  );
  await expect(error).toHaveText(
    "Something went wrong while signing in. Please try again.",
  );
  await expect(page.getByText("something new")).toHaveCount(0);

  // The provider in the address is named only when it is one we know
  await page.goto("/login?error=email_not_found&provider=github");
  await expect(error).toContainText(/^GitHub did not give us/);
  await page.goto("/login?error=email_not_found&provider=evil");
  await expect(error).toContainText(/^The sign-in service did not give us/);

  await page.goto("/login?signedOut=1");
  await expect(
    page.getByText(
      "You are signed out. Projects kept in this browser are still here.",
    ),
  ).toBeVisible();
});

test("Continue without an account goes to the home screen", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Continue without an account" })
    .click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("Your projects")).toBeVisible();
});

test("Continue without an account never goes to an address that needs an account or to another site", async ({
  page,
}) => {
  await page.goto(`/login?next=${encodeURIComponent("/p/abc?online=account")}`);
  await page
    .getByRole("button", { name: "Continue without an account" })
    .click();
  await expect(page).toHaveURL("/");

  await page.goto(`/login?next=${encodeURIComponent("//evil.example/x")}`);
  await page
    .getByRole("button", { name: "Continue without an account" })
    .click();
  await expect(page).toHaveURL("/");
});

test("a return address that leaves our site is refused when a sign-in starts", async ({
  page,
}) => {
  test.skip(!(await accountsOn(page)), "accounts are not set up");
  // The check of the return address is Better Auth's own. It is switched off in unit tests (NODE_ENV=test), so it is
  // tested here against the running server. (Its check of the Origin header applies only to requests that carry cookies.)
  const start = (data: Record<string, string>) =>
    page.request.post("/api/auth/sign-in/social", {
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
      },
      data: { provider: "github", ...data },
    });
  for (const callbackURL of [
    "//evil.example",
    "https://evil.example/x",
    "/\\evil.example",
  ]) {
    expect((await start({ callbackURL })).status(), callbackURL).toBe(403);
  }
  // Our own addresses are fine
  expect((await start({ callbackURL: "/p/abc" })).status()).toBe(200);
});

test("a sign-in that failed comes back to the invitation page itself, with our own sentence", async ({
  page,
}) => {
  // Never through /login: the invitation's secret is in this address
  await page.goto(
    "/invite/some-token?error=access_denied&error_description=Call%20555-0100&provider=github",
  );
  await expect(page.getByText("You cancelled the sign-in")).toBeVisible();
  await expect(page.getByText("555-0100")).toHaveCount(0);
});

// The gate itself (src/proxy.ts). Every test starts with the "Continue without an account" cookie (playwright.config.ts), so
// these ask for a first-time visitor instead. They need accounts to be set up on the dev server; otherwise they skip.
test.describe("the login page comes first for a first-time visitor", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the home screen sends a first-time visitor to the login page; 'continue' is remembered until the browser is closed", async ({
    page,
    browser,
  }) => {
    test.skip(!(await accountsOn(page)), "accounts are not set up");
    await page.goto("/");
    await expect(page).toHaveURL("/login");
    await page
      .getByRole("button", { name: "Continue without an account" })
      .click();
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Your projects")).toBeVisible();

    // Remembered: a reload and a later visit in the same browser go straight to the home screen
    await page.reload();
    await expect(page).toHaveURL("/");
    await page.goto("/");
    await expect(page.getByText("Your projects")).toBeVisible();

    // It is a session cookie: it has no expiry, so a closed browser forgets it
    const cookie = (await page.context().cookies()).find(
      (c) => c.name === "sceneroom-guest",
    );
    expect(cookie?.expires).toBe(-1);
    expect(cookie?.httpOnly).toBe(true);

    // Another browser (a new context) is a first-time visitor again
    const other = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const otherPage = await other.newPage();
    await otherPage.goto("/");
    await expect(otherPage).toHaveURL("/login");
    await other.close();
  });

  test("an online project goes through the login page and keeps only the checked parts of its address", async ({
    page,
  }) => {
    test.skip(!(await accountsOn(page)), "accounts are not set up");
    await page.goto("/p/abc?online=account&scene=s1&collab=x&token=SECRET");
    await expect(page).toHaveURL(
      `/login?next=${encodeURIComponent("/p/abc?online=account&scene=s1")}`,
    );
    await expect(
      page.getByText("Sign in to open this shared project."),
    ).toBeVisible();
    // After 'continue' it cannot open that project (it needs an account): the home screen
    await page
      .getByRole("button", { name: "Continue without an account" })
      .click();
    await expect(page).toHaveURL("/");
  });

  test("a local project and an old link open without the login page, and so does an invitation", async ({
    page,
  }) => {
    test.skip(!(await accountsOn(page)), "accounts are not set up");
    for (const address of [
      "/p/abc",
      "/p/abc?collab=ws%3A%2F%2Fx",
      "/invite/some-token",
    ]) {
      const answer = await page.request.get(address, { maxRedirects: 0 });
      expect(answer.status(), address).toBe(200);
    }
  });

  test("the logo in the editor also goes through the front door", async ({
    page,
  }) => {
    test.skip(!(await accountsOn(page)), "accounts are not set up");
    // Make a local project as someone who continued, then forget the choice (as a closed browser would)
    await page.context().addCookies([
      {
        name: "sceneroom-guest",
        value: "1",
        domain: "localhost",
        path: "/",
      },
    ]);
    await newProject(page);
    await page.context().clearCookies();
    await page.getByTitle(/Back to your projects/).click();
    await expect(page).toHaveURL("/login");
  });
});

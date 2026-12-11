import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { COLLAB_TEST_PORT, COLLAB_TEST_SECRET } from "./e2e/collabSettings";
import { GUEST_COOKIE, GUEST_COOKIE_VALUE } from "./src/auth/guestCookie";

/**
 * End-to-end tests: a real browser opens the real editor and clicks through it (see e2e/). Run them with
 * `pnpm test:e2e` from the repo root. They are not part of `pnpm test` (those are fast tests without a browser).
 *
 * The browser is Playwright's own Chromium, kept wherever PLAYWRIGHT_BROWSERS_PATH points (set it before running
 * `npx playwright install chromium` and before running the tests; see docs/overview/WHAT-WE-USED.md). The 3D view needs WebGL,
 * so Chromium is started with a software renderer (slower than a graphics card, but works with no screen).
 */
export default defineConfig({
  testDir: "./e2e",
  // One test at a time: they share the dev server and each makes projects in the browser's own storage
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    // Every test starts as someone who pressed "Continue without an account" on the login page, so the home screen opens
    // as it always did, whether or not this dev server has accounts (and so the login page in front of it). A test that
    // needs a first-time visitor passes an empty storageState itself. Contexts made with browser.newContext() get this too.
    storageState: {
      cookies: [
        {
          name: GUEST_COOKIE,
          value: GUEST_COOKIE_VALUE,
          domain: "localhost",
          path: "/",
          expires: -1,
          httpOnly: true,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: {
      args: [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist",
        // The voice tests: a made-up microphone (a beep) that needs no permission prompt and no real device
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    },
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  // Starts the dev server and the collab server (for the online tests) when they are not already running
  webServer: [
    {
      command: "pnpm dev",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 120_000,
      // For the account tests (e2e/accounts.spec.ts), when this server is started by the tests: a header can stand in
      // for the GitHub sign-in, and tokens are signed with the test collab server's secret. A server that was already
      // running without these makes those tests skip themselves. (Process variables win over .env.local.)
      env: {
        SCENEROOM_TEST_AUTH: "1",
        COLLAB_SECRET: COLLAB_TEST_SECRET,
        // So that removing a member in a test disconnects them from the test collab server at once
        COLLAB_ADMIN_URL: `http://127.0.0.1:${COLLAB_TEST_PORT}`,
        // Voice tests: no STUN server, so a call needs no internet (two windows on one machine find each other directly)
        NEXT_PUBLIC_VOICE_STUN_URLS: "off",
      },
    },
    {
      // Its documents are kept in memory only, so every run starts clean
      command: "pnpm start",
      cwd: "../collab-server",
      // Show its log in the test output (errors already show): it says who was refused or disconnected
      stdout: "pipe",
      url: `http://127.0.0.1:${COLLAB_TEST_PORT}`,
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        PORT: String(COLLAB_TEST_PORT),
        COLLAB_SECRET: COLLAB_TEST_SECRET,
        DB_PATH: ":memory:",
        // Empty = SQLite: a DATABASE_URL meant for the web app (as in CI) must not move the test documents to Postgres
        DATABASE_URL: "",
        FILES_DIR: join(tmpdir(), "sceneroom-e2e-files"),
        // The tests wait for the badge, not for a save: save quickly so a reload test does not wait long
      },
    },
  ],
});

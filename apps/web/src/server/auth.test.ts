import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { createDb, shouldRunDatabaseTests } from "@sceneroom/db";
import { createAuth } from "./auth";
import { readAccountsEnv } from "./accountsEnv";

// Uses the Docker Postgres (docker compose up -d). No GitHub call is made: only our own wiring is checked.
const env = readAccountsEnv({
  DATABASE_URL: "postgresql://sceneroom:sceneroom@127.0.0.1:5432/sceneroom",
  BETTER_AUTH_SECRET: "t".repeat(40),
  BETTER_AUTH_URL: "http://localhost:3000",
  GITHUB_CLIENT_ID: "test-client-id",
  GITHUB_CLIENT_SECRET: "test-client-secret",
  COLLAB_SECRET: "c".repeat(40),
});
if (!env.ok) throw new Error(env.problems.join(", "));
const db = createDb(env.env.DATABASE_URL);
const auth = createAuth(env.env, db);
const dbTests = await shouldRunDatabaseTests(env.env.DATABASE_URL);
const describeDb = dbTests ? describe : describe.skip;

if (dbTests) afterAll(() => db.$disconnect());

describeDb("sign-in wiring", () => {
  it("nobody is signed in without a cookie", async () => {
    const response = await auth.handler(
      new Request("http://localhost:3000/api/auth/get-session"),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
  });

  it("starting GitHub sign-in gives the GitHub address with our callback", async () => {
    const response = await auth.handler(
      new Request("http://localhost:3000/api/auth/sign-in/social", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ provider: "github", callbackURL: "/" }),
      }),
    );
    const body = (await response.json()) as { url: string };
    const url = new URL(body.url);
    expect(url.origin + url.pathname).toBe(
      "https://github.com/login/oauth/authorize",
    );
    expect(url.searchParams.get("client_id")).toBe("test-client-id");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/auth/callback/github",
    );
  });

  it("only GitHub is offered: email sign-up is not available", async () => {
    const response = await auth.handler(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: "a@b.test",
          password: "x".repeat(12),
          name: "A",
        }),
      }),
    );
    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});

// What a failed or cancelled sign-in does: where the person lands. The login page (src/app/login) explains each code.
describeDb("sign-in errors land on our login page", () => {
  afterEach(() => vi.unstubAllGlobals());

  const ORIGIN = "http://localhost:3000";
  const json = { "content-type": "application/json", origin: ORIGIN };

  /** Starts a sign-in like the login page does; returns the state GitHub would send back and the cookie to send with it. */
  async function startSignIn(body: Record<string, string>) {
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-in/social`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ provider: "github", ...body }),
      }),
    );
    expect(response.status).toBe(200);
    const { url } = (await response.json()) as { url: string };
    const state = new URL(url).searchParams.get("state")!;
    const cookie = response.headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ");
    return { state, cookie };
  }

  const callback = (query: string, cookie = "") =>
    auth.handler(
      new Request(`${ORIGIN}/api/auth/callback/github?${query}`, {
        headers: cookie ? { cookie } : {},
      }),
    );

  const where = (response: Response) => {
    expect(response.status).toBe(302);
    return new URL(response.headers.get("location")!, ORIGIN);
  };

  it("a callback without a state goes to /login with an error code", async () => {
    const address = where(await callback("code=abc"));
    expect(address.origin + address.pathname).toBe(`${ORIGIN}/login`);
    expect(address.searchParams.get("error")).toBe("state_not_found");
  });

  it("a state we never made goes to /login with an error code", async () => {
    const address = where(await callback("code=abc&state=not-a-real-state"));
    expect(address.pathname).toBe("/login");
    expect(address.searchParams.get("error")).toMatch(/^state_/);
  });

  it("pressing Cancel at GitHub comes back to the address the page gave, with access_denied", async () => {
    const errorCallbackURL = "/login?next=%2Fp%2Fabc&provider=github";
    const { state, cookie } = await startSignIn({
      callbackURL: "/p/abc",
      errorCallbackURL,
    });
    const address = where(
      await callback(`error=access_denied&state=${state}`, cookie),
    );
    expect(address.pathname).toBe("/login");
    expect(address.searchParams.get("error")).toBe("access_denied");
    // What the page put in its own error address is kept
    expect(address.searchParams.get("next")).toBe("/p/abc");
    expect(address.searchParams.get("provider")).toBe("github");
  });

  it("GitHub's token server failing comes back with an error code and the same return address", async () => {
    const { state, cookie } = await startSignIn({
      callbackURL: "/",
      errorCallbackURL: "/login?provider=github",
    });
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).startsWith("https://github.com/login/oauth/access_token")
        ? Promise.resolve(new Response("down", { status: 500 }))
        : realFetch(input, init),
    );
    const address = where(await callback(`code=abc&state=${state}`, cookie));
    expect(address.pathname).toBe("/login");
    expect(address.searchParams.get("error")).toBe("invalid_code");
    expect(address.searchParams.get("provider")).toBe("github");
  });

  // Not tested here: Better Auth switches its own check of the return address and the Origin header OFF when
  // NODE_ENV is "test" (create-context.mjs, `skipOriginCheck`). It is tested against the real dev server in
  // e2e/login.spec.ts ("a return address that leaves our site is refused").

  it("a provider that is not set up cannot be used", async () => {
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-in/social`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ provider: "google", callbackURL: "/" }),
      }),
    );
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
  });

  it("joining a second provider to an existing person is written down, and trusts no provider without proof", () => {
    expect(auth.options.account?.accountLinking).toEqual({
      enabled: true,
      trustedProviders: [],
    });
  });
});

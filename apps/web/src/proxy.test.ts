import { NextRequest } from "next/server";
import {
  getRedirectUrl,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

describe("where the proxy runs", () => {
  const runs = (url: string) => unstable_doesMiddlewareMatch({ config, url });

  it("on the home screen and on an online project", () => {
    expect(runs("/")).toBe(true);
    expect(runs("/p/abc?online=account")).toBe(true);
    expect(runs("/p/abc?online=account&scene=s1")).toBe(true);
  });

  it("not on a local project, an old link, the login page, an invitation, the API or files", () => {
    for (const url of [
      "/p/abc",
      "/p/abc?collab=ws%3A%2F%2Fx&token=t",
      "/p/abc?online=other",
      "/login",
      "/login?next=%2F",
      "/invite/some-token",
      "/api/me",
      "/api/auth/get-session",
      "/_next/static/chunks/a.js",
      "/favicon.ico",
    ]) {
      expect(runs(url), url).toBe(false);
    }
  });
});

describe("what the proxy does", () => {
  const ACCOUNTS = {
    DATABASE_URL: "postgresql://u:p@127.0.0.1:5432/db",
    BETTER_AUTH_SECRET: "a".repeat(32),
    BETTER_AUTH_URL: "http://localhost:3000",
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    COLLAB_SECRET: "b".repeat(64),
  };
  const withAccounts = (extra: Record<string, string> = {}) => {
    for (const [name, value] of Object.entries({ ...ACCOUNTS, ...extra })) {
      vi.stubEnv(name, value);
    }
  };
  const without = (names: string[]) => {
    for (const name of names) vi.stubEnv(name, "");
  };

  const ask = (url: string, headers: Record<string, string> = {}) =>
    proxy(new NextRequest(`http://localhost:3000${url}`, { headers }));
  const sentTo = (url: string, headers?: Record<string, string>) =>
    getRedirectUrl(ask(url, headers)) ?? null;

  it("sends a first-time visitor from the home screen to the login page", () => {
    withAccounts();
    expect(sentTo("/")).toBe("http://localhost:3000/login");
    const response = ask("/");
    expect(response.status).toBe(307);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("lets through someone who chose to continue without an account", () => {
    withAccounts();
    expect(sentTo("/", { cookie: "sceneroom-guest=1" })).toBeNull();
  });

  it("lets through someone with a session cookie (also the one used on https)", () => {
    withAccounts();
    expect(
      sentTo("/", { cookie: "better-auth.session_token=abc.def" }),
    ).toBeNull();
    expect(
      sentTo("/", { cookie: "__Secure-better-auth.session_token=abc.def" }),
    ).toBeNull();
  });

  it("sends an online project to the login page, with the way back, even after 'continue'", () => {
    withAccounts();
    const back =
      "http://localhost:3000/login?next=%2Fp%2Fabc%3Fonline%3Daccount%26scene%3Ds1";
    expect(sentTo("/p/abc?online=account&scene=s1")).toBe(back);
    expect(
      sentTo("/p/abc?online=account&scene=s1", { cookie: "sceneroom-guest=1" }),
    ).toBe(back);
    expect(
      sentTo("/p/abc?online=account&scene=s1", {
        cookie: "better-auth.session_token=abc.def",
      }),
    ).toBeNull();
  });

  it("an old link's collab address and token never travel into the login address", () => {
    withAccounts();
    expect(
      sentTo("/p/abc?online=account&token=SECRET&collab=ws%3A%2F%2Fx"),
    ).toBe("http://localhost:3000/login?next=%2Fp%2Fabc%3Fonline%3Daccount");
  });

  it("does nothing without accounts, or with LOGIN_PAGE=off", () => {
    without(["BETTER_AUTH_SECRET"]);
    expect(sentTo("/")).toBeNull();
    withAccounts({ LOGIN_PAGE: "off" });
    expect(sentTo("/")).toBeNull();
    expect(sentTo("/p/abc?online=account")).toBeNull();
  });

  it("a wrong LOGIN_PAGE value keeps the login page on, and is reported without its value", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    withAccounts({ LOGIN_PAGE: "perhaps" });
    expect(sentTo("/")).toBe("http://localhost:3000/login");
    expect(JSON.stringify(log.mock.calls)).not.toContain("perhaps");
    log.mockRestore();
  });

  describe("the test header (stands in for the sign-in in browser tests)", () => {
    it("counts as signed in only when the server was started with SCENEROOM_TEST_AUTH=1", () => {
      withAccounts();
      expect(sentTo("/", { "x-test-user": "alice" })).toBe(
        "http://localhost:3000/login",
      );
      withAccounts({ SCENEROOM_TEST_AUTH: "1" });
      expect(sentTo("/", { "x-test-user": "alice" })).toBeNull();
    });

    it("is ignored in a production build, even when the variable is set", () => {
      withAccounts({ SCENEROOM_TEST_AUTH: "1" });
      vi.stubEnv("NODE_ENV", "production");
      expect(sentTo("/", { "x-test-user": "alice" })).toBe(
        "http://localhost:3000/login",
      );
    });
  });
});

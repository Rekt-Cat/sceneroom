import { afterEach, describe, expect, it, vi } from "vitest";
import { withSoftCallbackFailures } from "./authErrors";

const BASE = "https://sceneroom.example";
const callback = (query = "") =>
  new Request(`${BASE}/api/auth/callback/github${query}`);

afterEach(() => vi.restoreAllMocks());

describe("a failure in the middle of a sign-in becomes a redirect to the login page", () => {
  it("an answer of 500 on the provider's callback", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await withSoftCallbackFailures(
      callback(),
      BASE,
      async () => new Response(null, { status: 500 }),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      `${BASE}/login?error=server_error&provider=github`,
    );
  });

  it("an exception on the provider's callback", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await withSoftCallbackFailures(
      callback(),
      BASE,
      async () => {
        throw new Error("database is down");
      },
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("error=server_error");
  });

  it("logs the address without its query (the query holds the one-time code and state)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await withSoftCallbackFailures(
      callback("?code=SECRET-CODE&state=SECRET-STATE"),
      BASE,
      async () => new Response(null, { status: 500 }),
    );
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain("/api/auth/callback/github");
    expect(logged).not.toContain("SECRET");
  });

  it("a callback address with an odd provider part gets no provider in the redirect", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await withSoftCallbackFailures(
      new Request(`${BASE}/api/auth/callback/a%20b`),
      BASE,
      async () => new Response(null, { status: 500 }),
    );
    expect(response.headers.get("location")).toBe(
      `${BASE}/login?error=server_error`,
    );
  });
});

describe("everything else is passed on unchanged", () => {
  it("a normal answer, and the library's own redirects, on the callback", async () => {
    for (const status of [200, 302, 400, 403]) {
      const answer = new Response(null, { status });
      const response = await withSoftCallbackFailures(
        callback(),
        BASE,
        async () => answer,
      );
      expect(response).toBe(answer);
    }
  });

  it("a 500 or an exception on any other address", async () => {
    const other = new Request(`${BASE}/api/auth/get-session`);
    const answer = new Response(null, { status: 500 });
    expect(
      await withSoftCallbackFailures(other, BASE, async () => answer),
    ).toBe(answer);
    await expect(
      withSoftCallbackFailures(other, BASE, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });
});

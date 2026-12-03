/**
 * The test-only sign-in. It lives in its own small file (no database code) so that the proxy (src/proxy.ts) can use the
 * same rule as the server routes.
 */

/** The header a browser test sends to act as a person without going through the sign-in provider (see `testUserId`). */
export const TEST_USER_HEADER = "x-test-user";

/**
 * Test-only sign-in. It exists only when the server is started with SCENEROOM_TEST_AUTH=1 (the browser tests do this)
 * and never in a production build: the round trip to GitHub cannot be done by a test, so tests send this header instead.
 */
export function testUserId(request: Headers): string | null {
  if (process.env.SCENEROOM_TEST_AUTH !== "1") return null;
  if (process.env.NODE_ENV === "production") return null;
  const id = request.get(TEST_USER_HEADER);
  return id && /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : null;
}

/**
 * "Continue without an account": a small cookie that makes the proxy (src/proxy.ts) show the home screen instead of the
 * login page. It is a preference, not a secret, and it protects nothing: every server route checks the sign-in itself.
 * It has no expiry, so the browser forgets it when it is closed.
 */
export const GUEST_COOKIE = "sceneroom-guest";
export const GUEST_COOKIE_VALUE = "1";

export function guestCookieOptions(production: boolean) {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: production,
  };
}

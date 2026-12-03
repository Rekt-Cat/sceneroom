import { needsAccount, safeReturnPath } from "./returnPath";

/**
 * What the proxy does with a request, as a plain function (no Next.js, no cookies read here) so that it can be tested
 * row by row. The login page is a front door, not a lock: this never protects data, the server routes do that.
 */

export type GateInput = {
  pathname: string;
  /** The query with its `?`, or an empty text. */
  search: string;
  /** A session cookie is present (the proxy cannot tell whether it is still valid), or the test header is. */
  signedIn: boolean;
  /** The "Continue without an account" cookie is present. */
  skippedLogin: boolean;
  /** Accounts are set up and `LOGIN_PAGE` is not off. When false, nothing is ever sent to the login page. */
  active: boolean;
};

export type GateDecision = { kind: "pass" } | { kind: "login"; next: string };

export function decideGate(input: GateInput): GateDecision {
  const { pathname, search, signedIn, skippedLogin, active } = input;
  if (!active || signedIn) return { kind: "pass" };
  if (pathname === "/") {
    return skippedLogin ? { kind: "pass" } : { kind: "login", next: "/" };
  }
  // An online project cannot work without an account, so skipping the login page does not help here
  const address = `${pathname}${search}`;
  if (pathname.startsWith("/p/") && needsAccount(address)) {
    return { kind: "login", next: safeReturnPath(address) };
  }
  return { kind: "pass" };
}

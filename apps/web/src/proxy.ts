import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { decideGate } from "@/auth/gate";
import { GUEST_COOKIE } from "@/auth/guestCookie";
import { loginAddress } from "@/auth/returnPath";
import { readAccountsEnv } from "@/server/accountsEnv";
import { readLoginPageMode } from "@/server/loginPageEnv";
import { testUserId } from "@/server/testUser";

/**
 * The front door (Next.js 16 calls this file a "proxy"; it used to be "middleware"): it runs on the server before a page
 * is sent. A visitor who is not signed in and has not chosen "Continue without an account" is sent to the login page; so
 * is anyone who opens an online project without an account. It looks only at cookies, never at the database: a session
 * cookie that is present may still be an ended session, and the login page does the real check. It is a front door, not
 * a lock: every server route checks the sign-in itself, whatever this does.
 *
 * It runs only where it is needed (the matcher below): not for files, the API, invitations or the login page itself.
 * The rules are in src/auth/gate.ts, where they are tested one by one.
 */

let reportedSetting = false;

export function proxy(request: NextRequest): NextResponse {
  try {
    const login = readLoginPageMode(process.env);
    if (login.problem && !reportedSetting) {
      reportedSetting = true;
      console.error(`${login.problem}. The login page stays on.`);
    }
    const decision = decideGate({
      pathname: request.nextUrl.pathname,
      search: request.nextUrl.search,
      // The test header stands in for the sign-in under the same rule as on the server (never in a production build)
      signedIn:
        getSessionCookie(request) !== null ||
        testUserId(request.headers) !== null,
      skippedLogin: request.cookies.has(GUEST_COOKIE),
      // Without accounts (a fresh clone, CI) there is nothing to sign in to
      active: readAccountsEnv(process.env).ok && login.mode === "on",
    });
    if (decision.kind === "login") {
      const response = NextResponse.redirect(
        new URL(loginAddress(decision.next), request.url),
      );
      // The answer depends on cookies: never let a shared cache keep it
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
  } catch (failure) {
    // A front door that fails must not lock anyone out
    console.error(
      "The login gate failed; letting the request through:",
      failure,
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    {
      source: "/p/:projectId",
      has: [{ type: "query", key: "online", value: "account" }],
    },
  ],
};

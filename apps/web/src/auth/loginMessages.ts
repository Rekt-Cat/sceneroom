/**
 * The sentences the login page shows. The address can carry an `error` code (from Better Auth or from us); the page
 * never prints that code or any description that came with it, only one of these fixed sentences.
 */

export const GENERAL_ERROR_TEXT =
  "Something went wrong while signing in. Please try again.";
export const START_FAILED_TEXT =
  "Could not start the sign-in. Check your connection and try again.";
export const NOT_SET_UP_TEXT =
  "Sign-in is not set up on this server. You can still use SceneRoom without an account.";
export const SESSION_CHECK_FAILED_TEXT =
  "We could not check whether you are signed in. You can still try to sign in, or continue without an account.";
export const SIGNED_OUT_TEXT =
  "You are signed out. Projects kept in this browser are still here.";
export const SHARED_PROJECT_TEXT = "Sign in to open this shared project.";
export const KEPT_IN_BROWSER_TEXT =
  "Your projects are kept in this browser, not in an account.";

const CANCELLED = new Set(["access_denied"]);
const TOOK_TOO_LONG = new Set(["no_code", "invalid_callback_request"]);
const NO_EMAIL = new Set(["email_not_found", "email_not_verified"]);
const NOT_LINKED = new Set(["account_not_linked", "unable_to_link_account"]);
const NOT_ANSWERING = new Set([
  "invalid_code",
  "unable_to_get_user_info",
  "internal_server_error",
  "server_error",
  "unable_to_update_account",
]);
const NOT_WORKING = new Set([
  "redirect_uri_mismatch",
  "application_suspended",
  "oauth_provider_not_found",
  "no_callback_url",
]);

/**
 * The sentence for an error code from the address. `providerLabel` (for example "GitHub") is used when the address says
 * which provider was used and we know it; otherwise the sentences speak of "the sign-in service".
 */
export function signInErrorText(code: unknown, providerLabel?: string): string {
  if (typeof code !== "string") return GENERAL_ERROR_TEXT;
  const known = code.toLowerCase();

  if (CANCELLED.has(known)) {
    return "You cancelled the sign-in. You can try again, or continue without an account.";
  }
  if (known.startsWith("state_") || TOOK_TOO_LONG.has(known)) {
    return "The sign-in took too long or was started in another window. Please try again.";
  }
  if (NO_EMAIL.has(known)) {
    return `${providerLabel ?? "The sign-in service"} did not give us a verified email address, so we could not sign you in. Check the email settings of your account there and try again.`;
  }
  if (NOT_LINKED.has(known)) {
    return "An account with this email already exists and was made with another sign-in method. Sign in the way you did before.";
  }
  if (NOT_ANSWERING.has(known) || known.startsWith("unable_to_create_")) {
    return `${providerLabel ?? "The sign-in service"} or our server did not answer properly. Please try again in a minute. You can keep working without an account meanwhile.`;
  }
  if (NOT_WORKING.has(known)) {
    return `${providerLabel ? `Sign-in with ${providerLabel}` : "Sign-in"} is not working on this site right now. You can keep working without an account.`;
  }
  return GENERAL_ERROR_TEXT;
}

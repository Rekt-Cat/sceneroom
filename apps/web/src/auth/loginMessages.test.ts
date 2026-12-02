import { describe, expect, it } from "vitest";
import { GENERAL_ERROR_TEXT, signInErrorText } from "./loginMessages";

describe("signInErrorText", () => {
  it("gives a sentence for every code Better Auth can send back from the sign-in", () => {
    const codes = [
      "access_denied",
      "no_code",
      "invalid_callback_request",
      "state_not_found",
      "state_mismatch",
      "state_invalid",
      "email_not_found",
      "email_not_verified",
      "account_not_linked",
      "unable_to_link_account",
      "invalid_code",
      "unable_to_get_user_info",
      "internal_server_error",
      "server_error",
      "unable_to_create_user",
      "unable_to_create_session",
      "unable_to_update_account",
      "redirect_uri_mismatch",
      "application_suspended",
      "oauth_provider_not_found",
      "no_callback_url",
    ];
    for (const code of codes) {
      expect(signInErrorText(code), code).not.toBe(GENERAL_ERROR_TEXT);
    }
  });

  it("codes are read in any letter case", () => {
    expect(signInErrorText("ACCESS_DENIED")).toBe(
      signInErrorText("access_denied"),
    );
  });

  it("an unknown or odd code gets the general sentence, and is never printed", () => {
    for (const code of [
      "something_new",
      "<script>alert(1)</script>",
      "call this number 555-0100",
      "",
      undefined,
      ["access_denied"],
      42,
    ]) {
      const text = signInErrorText(code);
      expect(text).toBe(GENERAL_ERROR_TEXT);
    }
  });

  it("names the provider when it is known, and speaks of the sign-in service when not", () => {
    expect(signInErrorText("email_not_found", "GitHub")).toMatch(
      /^GitHub did not/,
    );
    expect(signInErrorText("email_not_found")).toMatch(
      /^The sign-in service did not/,
    );
    expect(signInErrorText("redirect_uri_mismatch", "Google")).toContain(
      "Sign-in with Google is not working",
    );
    expect(signInErrorText("redirect_uri_mismatch")).toMatch(
      /^Sign-in is not working/,
    );
    expect(signInErrorText("invalid_code", "Google")).toMatch(
      /^Google or our server/,
    );
  });
});

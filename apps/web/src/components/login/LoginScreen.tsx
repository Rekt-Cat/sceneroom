import { APP_NAME } from "@sceneroom/shared";
import { continueWithoutAccount } from "@/app/login/actions";
import {
  KEPT_IN_BROWSER_TEXT,
  NOT_SET_UP_TEXT,
  SESSION_CHECK_FAILED_TEXT,
  SHARED_PROJECT_TEXT,
  SIGNED_OUT_TEXT,
} from "@/auth/loginMessages";
import type { ProviderButton } from "@/auth/providers";
import { loginAddress, needsAccount } from "@/auth/returnPath";
import { Icon } from "../viewport/icons";
import SignInButtons from "./SignInButtons";

const SECONDARY =
  "w-full rounded-md border border-ed-line-strong px-4 py-2 text-sm font-medium text-ed-text hover:bg-ed-raised focus-visible:outline-2 focus-visible:outline-ed-accent";

type Props = {
  /** The providers that are switched on; empty when accounts are not set up on this server. */
  providers: readonly ProviderButton[];
  /** Where to go after signing in: already checked by `safeReturnPath`. */
  next: string;
  /** The sentence for an error that came back in the address, or null. Never the code itself. */
  errorText: string | null;
  signedOut: boolean;
  /** The server could not check whether the visitor is signed in (the database is not answering). */
  checkFailed: boolean;
};

/**
 * The login page: what a visitor sees first. One button per sign-in provider, and a way to carry on without an account
 * (projects then stay in this browser). Same card as the invitation page. A server component: only the buttons need
 * the browser.
 */
export default function LoginScreen({
  providers,
  next,
  errorText,
  signedOut,
  checkFailed,
}: Props) {
  const accountsOn = providers.length > 0;
  return (
    <main className="grid min-h-dvh place-items-center bg-ed-bg p-6 text-ed-text">
      <div className="flex w-full max-w-md flex-col gap-4">
        <div className="flex items-center justify-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-[26px] place-items-center rounded-[7px] bg-linear-to-br from-[#6f80ff] to-[#4152d4] text-white"
          >
            <Icon name="cube" />
          </span>
          <span className="text-sm font-semibold tracking-tight">
            {APP_NAME}
          </span>
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-ed-line bg-ed-panel p-6">
          <h1 className="text-lg font-semibold">Sign in to {APP_NAME}</h1>

          {signedOut && (
            <p role="status" className="text-sm text-ed-text-2">
              {SIGNED_OUT_TEXT}
            </p>
          )}
          {errorText && (
            <p
              role="alert"
              data-testid="login-error"
              className="text-sm text-ed-danger"
            >
              {errorText}
            </p>
          )}
          {checkFailed && (
            <p role="alert" className="text-sm text-ed-danger">
              {SESSION_CHECK_FAILED_TEXT}
            </p>
          )}

          {accountsOn ? (
            <>
              <p className="text-sm text-ed-text-2">
                {needsAccount(next)
                  ? SHARED_PROJECT_TEXT
                  : "Sign in to share projects and work on them together."}
              </p>
              <SignInButtons
                providers={providers}
                callbackURL={next}
                errorPath={loginAddress(next)}
              />
            </>
          ) : (
            <p
              role="status"
              data-testid="login-not-set-up"
              className="text-sm text-ed-text-2"
            >
              {NOT_SET_UP_TEXT}
            </p>
          )}

          <form action={continueWithoutAccount} className="flex flex-col gap-2">
            <input type="hidden" name="next" value={next} />
            <button type="submit" className={SECONDARY}>
              Continue without an account
            </button>
            <p className="text-xs text-ed-text-3">{KEPT_IN_BROWSER_TEXT}</p>
          </form>
        </div>
      </div>
    </main>
  );
}

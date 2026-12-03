import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { providerById, providerButtons } from "@/auth/providers";
import { signInErrorText } from "@/auth/loginMessages";
import { safeReturnPath } from "@/auth/returnPath";
import LoginScreen from "@/components/login/LoginScreen";
import { getAccounts } from "@/server/auth";
import { getCurrentUser } from "@/server/session";

// The address may hold a project id: never pass it on to another site through the Referer header, and keep the page
// out of search results
export const metadata: Metadata = {
  title: "Sign in | SceneRoom",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

/** The first value of a query parameter that may have been repeated. */
const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * The login page. The proxy (src/proxy.ts) only looks for a session cookie; the real check is here: someone who is
 * really signed in is sent on, and a leftover cookie of a finished session just shows the page.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const next = safeReturnPath(first(query.next));
  const accounts = getAccounts();

  let checkFailed = false;
  let signedIn = false;
  if (accounts) {
    try {
      signedIn = (await getCurrentUser()) !== null;
    } catch (failure) {
      console.error("The login page could not check the sign-in:", failure);
      checkFailed = true;
    }
  }
  // Outside the try: redirect() works by throwing
  if (signedIn) redirect(next);

  const code = first(query.error);
  const provider = providerById(first(query.provider));
  return (
    <LoginScreen
      providers={
        accounts
          ? providerButtons(accounts.env.providers.map(({ id }) => id))
          : []
      }
      next={next}
      errorText={code ? signInErrorText(code, provider?.label) : null}
      signedOut={first(query.signedOut) === "1"}
      checkFailed={checkFailed}
    />
  );
}

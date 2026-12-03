import type { Metadata } from "next";
import InviteScreen from "@/components/home/InviteScreen";
import { signInErrorText } from "@/auth/loginMessages";
import { providerById, providerButtons } from "@/auth/providers";
import { getAccounts } from "@/server/auth";

// The secret is in the address: never pass it on to another site through the Referer header
export const metadata: Metadata = {
  title: "Invitation | SceneRoom",
  referrer: "no-referrer",
};

/** The first value of a query parameter that may have been repeated. */
const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * The page an invitation link opens. The secret in the address says which invitation. A sign-in that failed comes back
 * here with an `error` code, which is shown as one of our own sentences (never the code or any text that came with it).
 */
export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const accounts = getAccounts();
  const code = first(query.error);
  return (
    <InviteScreen
      token={token}
      providers={
        accounts
          ? providerButtons(accounts.env.providers.map(({ id }) => id))
          : []
      }
      signInError={
        code
          ? signInErrorText(code, providerById(first(query.provider))?.label)
          : null
      }
    />
  );
}

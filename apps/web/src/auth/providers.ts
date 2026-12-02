/**
 * The sign-in providers SceneRoom knows (browser-safe: no settings are read here). Everything that depends on a provider
 * reads this list: the settings check (server/accountsEnv.ts), the sign-in setup (server/auth.ts) and the buttons on the
 * login page. Adding Google later = one more entry here, its two settings in `.env.local` and on Vercel, and nothing else.
 * How: docs/dev/SETUP-ACCOUNTS.md ("Adding a sign-in provider").
 */

export type SignInProvider = {
  /** Better Auth's provider id; the callback address is `/api/auth/callback/<id>`. */
  id: string;
  /** The name people read on the button and in messages. */
  label: string;
  /** A social (OAuth) sign-in. Email and password or magic links would be another kind, with their own form. */
  kind: "social";
  /** The names of the two settings that switch this provider on (both or neither). */
  clientIdVar: string;
  clientSecretVar: string;
};

/** The known providers, in the order of their buttons. */
export const SIGN_IN_PROVIDERS: readonly SignInProvider[] = [
  {
    id: "github",
    label: "GitHub",
    kind: "social",
    clientIdVar: "GITHUB_CLIENT_ID",
    clientSecretVar: "GITHUB_CLIENT_SECRET",
  },
];

/** The provider with this id, or undefined (also for anything that is not text: the id may come from an address). */
export function providerById(
  id: unknown,
  providers: readonly SignInProvider[] = SIGN_IN_PROVIDERS,
): SignInProvider | undefined {
  return typeof id === "string"
    ? providers.find((provider) => provider.id === id)
    : undefined;
}

/** What the login page needs to draw a button; no setting values. */
export type ProviderButton = Pick<SignInProvider, "id" | "label">;

export function providerButtons(
  ids: readonly string[],
  providers: readonly SignInProvider[] = SIGN_IN_PROVIDERS,
): ProviderButton[] {
  return providers
    .filter((provider) => ids.includes(provider.id))
    .map(({ id, label }) => ({ id, label }));
}

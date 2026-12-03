import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { createDb, type Db } from "@sceneroom/db";
import { readAccountsEnv, type AccountsEnv } from "./accountsEnv";

/**
 * Better Auth's setting for the providers that are switched on (src/auth/providers.ts lists the known ones). Its own
 * callback address for each is `/api/auth/callback/<id>`.
 */
export function buildSocialProviders(env: Pick<AccountsEnv, "providers">) {
  return Object.fromEntries(
    env.providers.map(({ id, clientId, clientSecret }) => [
      id,
      { clientId, clientSecret },
    ]),
  );
}

/** Builds the sign-in system (Better Auth) on top of the accounts database, for the providers that are set up. */
export function createAuth(env: AccountsEnv, db: Db) {
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: prismaAdapter(db, { provider: "postgresql" }),
    socialProviders: buildSocialProviders(env),
    // A sign-in that fails after the person comes back from the provider and has no address of its own to return to (for
    // example "the sign-in took too long") lands on our login page, which shows a sentence in plain words
    onAPIError: { errorURL: "/login" },
    // Written down on purpose, not left to the library's defaults: a provider's account is joined to an existing person
    // only when the provider reports the same email as verified (and the stored email is verified too). The list of
    // providers that are trusted without that proof stays EMPTY: never add a provider that does not verify emails, or
    // anyone could take over an account by signing up there with someone else's address.
    account: { accountLinking: { enabled: true, trustedProviders: [] } },
    // Must be last: lets server code (route handlers, server actions) set the session cookie
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

type Accounts = { auth: Auth; db: Db; env: AccountsEnv };
const cache = globalThis as unknown as { sceneroomAccounts?: Accounts };

/**
 * The accounts system, made on first use and reused (also across dev-server reloads, so the database connections do not
 * pile up). null = accounts are not set up on this machine; the editor then works as before.
 */
export function getAccounts(): Accounts | null {
  if (cache.sceneroomAccounts) return cache.sceneroomAccounts;
  const result = readAccountsEnv(process.env);
  if (!result.ok) return null;
  const db = createDb(result.env.DATABASE_URL);
  cache.sceneroomAccounts = {
    auth: createAuth(result.env, db),
    db,
    env: result.env,
  };
  return cache.sceneroomAccounts;
}

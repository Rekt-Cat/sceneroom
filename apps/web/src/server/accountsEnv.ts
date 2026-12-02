import { z } from "zod";
import { SIGN_IN_PROVIDERS, type SignInProvider } from "@/auth/providers";

/** The settings accounts need (apps/web/.env.example). All of them are required together; none = accounts are off. */
const baseSchema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
  BETTER_AUTH_URL: z.url(),
  COLLAB_SECRET: z.string().min(32, "must be at least 32 characters"),
  /**
   * The HTTP address of the collab server (for example http://127.0.0.1:1234), used to tell it to disconnect someone who was
   * removed. Optional: without it a removed person is cut off at their next connect (within an hour) instead of at once.
   */
  COLLAB_ADMIN_URL: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.url().optional(),
  ),
});

/** A sign-in provider whose id and secret are both set. */
export type ConfiguredProvider = {
  id: string;
  clientId: string;
  clientSecret: string;
};

export type AccountsEnv = z.infer<typeof baseSchema> & {
  /** The providers that are switched on, in the order of the registry (src/auth/providers.ts). At least one. */
  providers: ConfiguredProvider[];
};

export type AccountsEnvResult =
  { ok: true; env: AccountsEnv } | { ok: false; problems: string[] };

const isSet = (value: string | undefined): value is string =>
  value !== undefined && value.trim() !== "";

/**
 * A provider is on when its id and its secret are both set. One without the other is a mistake that is named (a half
 * set provider would silently disappear from the login page).
 */
function readProviders(
  source: Record<string, string | undefined>,
  registry: readonly SignInProvider[],
): { providers: ConfiguredProvider[]; problems: string[] } {
  const providers: ConfiguredProvider[] = [];
  const problems: string[] = [];
  for (const provider of registry) {
    const clientId = source[provider.clientIdVar];
    const clientSecret = source[provider.clientSecretVar];
    if (isSet(clientId) && isSet(clientSecret)) {
      providers.push({ id: provider.id, clientId, clientSecret });
    } else if (isSet(clientId) || isSet(clientSecret)) {
      problems.push(
        `${isSet(clientId) ? provider.clientSecretVar : provider.clientIdVar}: required together with ${isSet(clientId) ? provider.clientIdVar : provider.clientSecretVar}`,
      );
    }
  }
  if (providers.length === 0 && problems.length === 0) {
    const names = registry
      .map(
        (provider) => `${provider.clientIdVar} and ${provider.clientSecretVar}`,
      )
      .join(", or ");
    problems.push(`sign-in provider: set ${names}`);
  }
  return { providers, problems };
}

/**
 * Reads and checks the accounts settings. The problems name the variables, never their values. At least one sign-in
 * provider must be set up; `registry` is the list of known providers (tests pass their own).
 */
export function readAccountsEnv(
  source: Record<string, string | undefined>,
  registry: readonly SignInProvider[] = SIGN_IN_PROVIDERS,
): AccountsEnvResult {
  const parsed = baseSchema.safeParse(source);
  const { providers, problems: providerProblems } = readProviders(
    source,
    registry,
  );
  const problems = [
    ...(parsed.success
      ? []
      : parsed.error.issues.map(
          (issue) => `${issue.path.join(".")}: ${issue.message}`,
        )),
    ...providerProblems,
  ];
  if (!parsed.success || problems.length > 0) return { ok: false, problems };
  return { ok: true, env: { ...parsed.data, providers } };
}

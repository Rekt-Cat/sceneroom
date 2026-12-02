"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/auth/authClient";
import { START_FAILED_TEXT } from "@/auth/loginMessages";
import type { ProviderButton } from "@/auth/providers";

const BUTTON =
  "w-full rounded-md bg-ed-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-wait disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ed-accent";

type Props = {
  /** The providers that are switched on (from the server; no settings). One button each. */
  providers: readonly ProviderButton[];
  /** Where to go after signing in: an address on this site, already checked. */
  callbackURL: string;
  /** Where a failed sign-in comes back to (a path, with or without a query); `provider=<id>` is added to it. */
  errorPath: string;
};

/**
 * "Sign in with <provider>", one button for each provider that is set up. Pressing one asks Better Auth to start the
 * sign-in; the browser then leaves for the provider. Used by the login page and by the invitation page.
 */
export default function SignInButtons({
  providers,
  callbackURL,
  errorPath,
}: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Coming back with the browser's Back button shows this page again as it was left: ready for another try
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setBusyId(null);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function start(provider: ProviderButton) {
    setProblem(null);
    setBusyId(provider.id);
    const joiner = errorPath.includes("?") ? "&" : "?";
    try {
      const result = await authClient.signIn.social({
        provider: provider.id,
        callbackURL,
        errorCallbackURL: `${errorPath}${joiner}provider=${encodeURIComponent(provider.id)}`,
      });
      if (result.error) throw new Error(result.error.message);
    } catch (failure) {
      console.error("Sign-in could not be started:", failure);
      setProblem(START_FAILED_TEXT);
      setBusyId(null);
    }
  }

  const busy = providers.find((provider) => provider.id === busyId);
  return (
    <div className="flex flex-col gap-2">
      {providers.map((provider) => (
        <button
          key={provider.id}
          type="button"
          className={BUTTON}
          disabled={busyId !== null}
          aria-busy={busyId === provider.id}
          onClick={() => void start(provider)}
        >
          {busyId === provider.id
            ? `Opening ${provider.label}…`
            : `Sign in with ${provider.label}`}
        </button>
      ))}
      {/* Always present, so that screen readers announce the text when it appears */}
      <p role="status" className="sr-only">
        {busy ? `Opening ${busy.label}…` : ""}
      </p>
      {problem && (
        <p role="alert" className="text-sm text-ed-danger">
          {problem}
        </p>
      )}
    </div>
  );
}

"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  GUEST_COOKIE,
  GUEST_COOKIE_VALUE,
  guestCookieOptions,
} from "@/auth/guestCookie";
import { guestDestination } from "@/auth/returnPath";

/**
 * "Continue without an account": remembers that choice until the browser is closed, then goes where the person was
 * going (the home screen, or a local project). Next.js checks that a Server Action is called from our own site. The
 * address comes from the form, so it goes through the same check as every return address.
 */
export async function continueWithoutAccount(
  formData: FormData,
): Promise<void> {
  const store = await cookies();
  store.set(
    GUEST_COOKIE,
    GUEST_COOKIE_VALUE,
    guestCookieOptions(process.env.NODE_ENV === "production"),
  );
  const next = formData.get("next");
  redirect(guestDestination(typeof next === "string" ? next : "/"));
}

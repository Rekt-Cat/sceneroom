import { headers } from "next/headers";
import { getAccounts } from "./auth";
import { testUserId } from "./testUser";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
};

/** Who is signed in for this request, or null (not signed in, or accounts are not set up). */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const accounts = getAccounts();
  if (!accounts) return null;
  const requestHeaders = await headers();

  const testId = testUserId(requestHeaders);
  if (testId) {
    const user = await accounts.db.user.upsert({
      where: { id: testId },
      update: {},
      create: { id: testId, name: testId, email: `${testId}@example.test` },
    });
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
    };
  }

  const session = await accounts.auth.api.getSession({
    headers: requestHeaders,
  });
  if (!session) return null;
  const { id, name, email, image } = session.user;
  return { id, name, email, image: image ?? null };
}

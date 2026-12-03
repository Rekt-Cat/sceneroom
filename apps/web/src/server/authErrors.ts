const CALLBACK_PREFIX = "/api/auth/callback/";
const PROVIDER_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** True for the address a provider sends the person back to after they approve (or cancel) the sign-in. */
function callbackProvider(request: Request): string | null | undefined {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith(CALLBACK_PREFIX)) return undefined;
  const id = pathname.slice(CALLBACK_PREFIX.length);
  return PROVIDER_ID.test(id) ? id : null;
}

/**
 * Better Auth answers most sign-in problems with a redirect that our login page can explain. A few failures it does not
 * catch (the database failing while the account is made, for example) end in a blank 500 page in the middle of the
 * sign-in. For the provider's callback address only, this turns such a failure (an answer of 500 or an exception) into a
 * redirect to the login page. Everything else is passed on unchanged. Only the address without its query is logged: the
 * query holds the one-time code and state of the sign-in.
 */
export async function withSoftCallbackFailures(
  request: Request,
  baseUrl: string,
  run: () => Promise<Response>,
): Promise<Response> {
  const provider = callbackProvider(request);
  if (provider === undefined) return run();

  const softened = () => {
    const query = new URLSearchParams({ error: "server_error" });
    if (provider) query.set("provider", provider);
    return new Response(null, {
      status: 302,
      headers: { Location: new URL(`/login?${query}`, baseUrl).toString() },
    });
  };
  const where = new URL(request.url).pathname;
  try {
    const response = await run();
    if (response.status < 500) return response;
    console.error(`Sign-in callback failed (${response.status}) at ${where}`);
    return softened();
  } catch (failure) {
    console.error(`Sign-in callback threw at ${where}:`, failure);
    return softened();
  }
}

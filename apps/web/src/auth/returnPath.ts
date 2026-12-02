/**
 * Where a person goes after signing in (the `next` address of the login page). It comes from the address bar, so it is
 * never trusted: only our own home screen and project addresses get through, rebuilt from checked parts.
 */

const BASE = "http://sceneroom.invalid";
const MAX_LENGTH = 512;
/** The same rule as a project or scene id on the server (src/server/projectSchemas.ts). */
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const PROJECT_PATH = /^\/p\/([A-Za-z0-9_-]{1,64})$/;

/**
 * A safe address on this site to return to: `/`, or `/p/<id>` with only the `online=account` and `scene=<id>` parts of
 * its query. Anything else (another site, `//host`, a backslash, encoded slashes, control characters, an address that is
 * too long, `/login`, `/api/...`, `/invite/...`) gives `/`.
 */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.length > MAX_LENGTH) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  // Control characters and backslashes are read differently by different browsers
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  // Encoded slashes in the path hide a path step. (The query is rebuilt below from checked parts, so they cannot pass there.)
  if (/%2f|%5c/i.test(value.split(/[?#]/, 1)[0] ?? "")) return "/";

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE) return "/";

  const project = PROJECT_PATH.exec(url.pathname);
  if (!project) return "/";

  const query = new URLSearchParams();
  if (url.searchParams.get("online") === "account") {
    query.set("online", "account");
  }
  const scene = url.searchParams.get("scene");
  if (scene !== null && ID.test(scene)) query.set("scene", scene);
  const text = query.toString();
  return text ? `${url.pathname}?${text}` : url.pathname;
}

/** True when the address can only work with an account: an online project (`?online=account`). */
export function needsAccount(path: string): boolean {
  const safe = safeReturnPath(path);
  return new URL(safe, BASE).searchParams.get("online") === "account";
}

/** Where "Continue without an account" goes: back to the address, unless that needs an account (then home). */
export function guestDestination(path: string): string {
  return needsAccount(path) ? "/" : safeReturnPath(path);
}

/**
 * The login page's address, carrying where to go afterwards (left out when that is the home screen) and, when known,
 * which provider was used (so an error message can name it).
 */
export function loginAddress(next: string, provider?: string): string {
  const safe = safeReturnPath(next);
  const query = new URLSearchParams();
  if (safe !== "/") query.set("next", safe);
  if (provider !== undefined && ID.test(provider)) {
    query.set("provider", provider);
  }
  const text = query.toString();
  return text ? `/login?${text}` : "/login";
}

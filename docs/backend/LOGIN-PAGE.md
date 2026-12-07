# The login page (front door before the home screen)

Status: **built 2026-12-02** (commits "Login: sign-in provider registry…", "Login page: logo…", "Turn the login gate on…").
Context: `ACCOUNTS.md` (accounts, members), `docs/dev/SETUP-ACCOUNTS.md` (setup), diagram `docs/diagrams/backend/login-flow.svg`.

## 1. What a visitor sees

- A first-time visitor who opens `/` is sent to `/login`: cube logo, "SceneRoom", and a card with one "Sign in with
  <provider>" button per provider that is set up (today GitHub) and **Continue without an account**.
- **Continue** is remembered until the browser is closed (a cookie without an expiry). SceneRoom is local-first: projects
  live in the browser, so an account is an extra for sharing, not a requirement. The page says so.
- A signed-in visitor at `/login` is sent on to the address they came from (`next`) or `/`.
- An online project link (`/p/<id>?online=account`) opened while signed out goes to `/login?next=…` first and comes back
  after sign-in. "Continue" cannot open it (it needs an account), so it goes to the home screen.
- Sign-out lands on `/login` with "You are signed out. Projects kept in this browser are still here."
- The header "Sign in" on the home screen is a link to `/login`.
- Never touched by the gate: `/p/<id>` without `online=account` (local projects), old `?collab=` links, `/invite/*` (its own
  page and button), `/api/*`, `/login` itself.

## 2. A front door, not a lock

The gate only decides which page a browser sees first. **Every server route still checks the sign-in and the role itself**
(`getCurrentUser()`, member roles); a browser test proves `/api/projects` and the token route answer 401 with only the guest
cookie. Anyone can set the guest cookie by hand and gain nothing.

## 3. How it works

| Part                | File (`apps/web/src/`)                                                        | Job                                                                                                                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The gate            | `proxy.ts`                                                                    | Next 16's `proxy` (was `middleware`). Cookie check only, never the database. Matcher: `/` and `/p/:id` with `online=account`. Redirects 307 with `Cache-Control: no-store`. An error inside lets the request through.            |
| The rules           | `auth/gate.ts`                                                                | `decideGate()`: a plain function, tested row by row.                                                                                                                                                                             |
| Safe return address | `auth/returnPath.ts`                                                          | `safeReturnPath()` accepts only `/` and `/p/<id>` (keeps only `online=account` and `scene=<id>`). Refuses other sites, `//`, backslashes, encoded slashes, control characters, over 512 characters, `/login`, `/api`, `/invite`. |
| Provider list       | `auth/providers.ts`                                                           | The registry: id, label, the two env variable names. One source for the settings check, Better Auth setup and the buttons.                                                                                                       |
| Texts               | `auth/loginMessages.ts`                                                       | One sentence per Better Auth error code; unknown codes get a general sentence; the text that came with the error is never shown.                                                                                                 |
| Guest cookie        | `auth/guestCookie.ts`                                                         | `sceneroom-guest=1`: `Path=/`, `HttpOnly`, `SameSite=Lax`, `Secure` in production, no expiry. Set by the Server Action in `app/login/actions.ts`, read only by the proxy.                                                        |
| The page            | `app/login/page.tsx`, `components/login/LoginScreen.tsx`, `SignInButtons.tsx` | The Server Component checks the real session; the buttons call `authClient.signIn.social` with a safe `callbackURL` and an `errorCallbackURL` back to `/login`.                                                                  |
| Settings            | `server/accountsEnv.ts`, `server/loginPageEnv.ts`                             | Zod checks. Accounts are on only when the settings are valid. `LOGIN_PAGE` is `on` (default) or `off`.                                                                                                                           |
| Errors              | `server/auth.ts` (`onAPIError.errorURL: "/login"`), `server/authErrors.ts`    | Sign-in errors land on our page; a blank 500 from the callback becomes a redirect with `error=server_error`.                                                                                                                     |
| Test sign-in        | `server/testUser.ts`                                                          | The `x-test-user` header (only with `SCENEROOM_TEST_AUTH=1` and not a production build); the proxy treats it as signed in.                                                                                                       |

The gate is active only when accounts are set up **and** `LOGIN_PAGE` is not `off`. A fresh clone and CI (no accounts)
behave as before.

| Address                  | Signed out, no cookie  | Signed out, guest cookie | Signed in            |
| ------------------------ | ---------------------- | ------------------------ | -------------------- |
| `/`                      | 307 to `/login`        | home                     | home                 |
| `/login`                 | the page               | the page                 | 307 to `next` or `/` |
| `/p/<id>`                | editor                 | editor                   | editor               |
| `/p/<id>?online=account` | 307 to `/login?next=…` | same                     | editor, online       |
| `/invite/<secret>`       | invite page            | same                     | "Accept invitation"  |

## 4. Emergency switch

Set `LOGIN_PAGE=off` in Vercel (Settings, Environment Variables) and press **Redeploy**: changed settings apply only to new
deployments. A wrong value counts as `on` and the log names the variable, never its value.

## 5. Adding another provider (for example Google)

The database needs no change: `User` (unique email) and `Account` (providerId, accountId) already hold several methods, and
projects, members and tokens use `user.id`.

1. Create the OAuth app and register **both** redirect addresses: `http://localhost:3000/api/auth/callback/<id>` and
   `https://sceneroom.vercel.app/api/auth/callback/<id>`. (Google also needs a consent screen; while it is in "testing" only
   listed test users can sign in.)
2. Put `<ID>_CLIENT_ID` and `<ID>_CLIENT_SECRET` in `apps/web/.env.local` and in Vercel (then Redeploy). Both or neither:
   one without the other is a named problem.
3. Add one entry to `SIGN_IN_PROVIDERS` in `src/auth/providers.ts`, and a test.

The login page, invite page and Better Auth set-up read the list, so no UI change. **Linking policy** (`createAuth`,
`account.accountLinking`, `trustedProviders: []`): a second provider joins an existing person only when it reports the
email as verified **and** the stored email is verified; otherwise sign-in fails with `account_not_linked`. Never list a
provider in `trustedProviders` that does not verify emails. Not yet checked: whether Google reports `emailVerified`.

## 6. Risks

- **Cost:** `/` was a static file and is now a function call (the proxy) on every visit; bots without a
  cookie cost two. Vercel Hobby: 1M invocations and 4 h CPU a month; over that the whole site is paused. Watch Vercel's usage
  page. The proxy has no database call, no network call, no retry and no timer. `/login` makes one database read per view.
- **Stored data:** no new table; one session cookie; one server setting.
- **Lockout:** none, the page is skippable.
- **Accessibility:** real heading, buttons and links, visible focus, errors `role="alert"`, waiting `role="status"`.
- **Not verified:** wrong `GITHUB_CLIENT_ID` behaviour; whether each proxy run counts as one Vercel invocation; whether
  Vercel preview deployments get the accounts settings; whether `/login` skips the database when there is no cookie.

## 7. Tests

Vitest: `gate`, `returnPath`, `providers`, `loginMessages`, `loginPageEnv`, `accountsEnv`, `socialProviders`, `authErrors`,
`proxy` (matcher and redirects), and database tests in `auth.test.ts` (callback without state, Cancel, token server failing,
unconfigured provider, linking policy). Playwright: `e2e/login.spec.ts` (gate, Continue, online link, safe addresses),
`e2e/loginAccounts.spec.ts` (signed in, 401 with only the guest cookie), `e2e/signin.spec.ts`. The default browser state
carries the guest cookie (`playwright.config.ts`); a test for a first-time visitor passes an empty `storageState`.
In GitHub CI the browser job runs the login tests with accounts off, then every test with accounts on (a throwaway
Postgres, made-up GitHub settings, a new secret per run). `E2E_REQUIRE_ACCOUNTS=1` makes account tests fail there instead
of skipping.

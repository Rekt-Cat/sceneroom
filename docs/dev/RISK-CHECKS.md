# Risk checks: cost, data, access, accessibility

Questions to answer before calling a change finished. They apply to people and to AI agents. Run the sections that match the
change, and all of them before a deployment.

Open findings are kept in `OPEN-RISKS.local.md` in this folder. Git ignores that file, because this repository is public and
the site is live: **do not copy details of an unfixed security problem into a tracked file, commit message or pull request.**
If the file is missing (a fresh clone or another computer), that does not mean there are no open risks.

## Which sections to run

| The change touches                                                     | Sections   |
| ---------------------------------------------------------------------- | ---------- |
| An API route, WebSocket message, upload or download                    | 1, 2, 3    |
| Sign-in, roles, invitations, tokens, deleting anything                 | 2, 3       |
| Retries, timers, polling, background work, server functions            | 1          |
| Buttons, dialogs, menus, forms, images, colours                        | 4          |
| Email, text messages, notifications                                    | 5          |
| Deployment, hosting plans, a new outside service                       | 1, 2, 3, 6 |
| A new dependency, GitHub Action, hook, script or Claude skill          | 6          |
| Anything written to a tracked file, a commit message or a pull request | 6          |

## 1. Cost, limits and runaway work

- Is there a limit on size, on count and on rate, enforced on the server? Add up the worst case for one account.
- Does the limit hold when many requests arrive at the same moment?
- Does every retry have a longer wait each time, a ceiling, and a stop for errors that will not go away (too big, not
  allowed, not valid)?
- Can any function or job call itself, directly or through the network, without an end?
- Do timers and polling stop when the screen that needs them is closed?
- For each outside service: what is free, what happens beyond it, and is a spending cap set? An alert only tells you; it
  does not stop the spending.

## 2. Stored data

- Does the browser ever talk to a database or bucket directly? Today it does not. If that changes, access rules in that
  service (for example row level security) must be on and tested first.
- Deleting something: is **all** of it gone (database rows, documents, files), and can nobody else take over its id?
- Can a save that is still waiting bring deleted data back?
- Are only public values named `NEXT_PUBLIC_...`? Are secrets absent from the repository, the logs and the pages?

## 3. Permissions

- Does the server check who is asking, and what they may do, on every route, message and file request?
- When access is removed or lowered, does the **server** refuse the old access at once? Test it with a client that keeps and
  reuses what it was given before, not only with our own editor.
- Does a test cover the refused case, not only the allowed one?

## 4. Accessibility

- Can everything be done with the keyboard? Pointer-only actions (dragging, drawing on a canvas) need another way.
- Do dialogs take the focus, close with Escape and give the focus back?
- Do controls and images have names (labels, alt text; empty alt text for decoration)?
- Does text reach a contrast of 4.5 to 1 against its background?

## 5. Messages to people

SceneRoom sends none today. Before adding any: get consent first (written consent for marketing texts), offer a way to stop,
limit how many can be sent, and check the law where the recipients live.

## 6. Secrets, confidential data and supply chain

- Is anything written that must not be public: a key, token, password, connection string, real name, employer or client
  name, internal address, or a machine path with a user name? Look in code, docs, tests, logs, screenshots, commit messages
  and pull request text. The rules are in `CLAUDE.md` ("Secrets and confidential data").
- Do secrets live only in git-ignored files or the host's secret store? Are values the browser can see (`NEXT_PUBLIC_...`)
  free of secrets?
- Did the secret scan pass (`.gitleaks.toml`, in CI and in the Git hooks)? A bypassed hook is not a pass.
- A new dependency, GitHub Action, hook, script or skill runs with your rights: who maintains it, when was it last updated,
  does it run install scripts or download code, does it send data out? Pin Actions to a full commit.
- Does a commit message, pull request or issue text describe an unfixed security problem? Use neutral wording only.
- If a secret may have leaked: `docs/dev/LEAKED-SECRET.md` (rotate first).

## How to check

- `pnpm lint`, `pnpm check-types` and `pnpm test`.
- Search for retries and timers: `git grep -nE 'setTimeout|setInterval|retry' -- apps packages`
- Extra accessibility lint, from `apps/web`: `./node_modules/.bin/eslint src --rule 'jsx-a11y/label-has-associated-control: warn' --rule 'jsx-a11y/no-static-element-interactions: warn' --rule 'jsx-a11y/interactive-supports-focus: warn'`.
  Read each warning before acting; some are false alarms.
- Also try the change by hand with the keyboard only.

# SceneRoom: instructions for Claude Code

Real-time collaborative 3D scene editor in the browser ("Figma for 3D"). The owner is learning modern web
development with this project, so correctness, clear structure and documentation matter more than speed hacks.

## Read first in a new session

1. `docs/overview/PLAN.md` ("Current status" block at the top = where we are and the next action)
2. `docs/overview/DECISIONS.md` (why things are the way they are)
3. `docs/overview/WHAT-WE-USED.md` (running list of tools and libraries) and `docs/overview/WHY-THESE-TOOLS.md` (why each tool and not its alternatives)
4. Working on the online part: `docs/backend/COLLABORATION.md` (design and build steps M1 to M9) and `docs/backend/ACCOUNTS.md` (accounts, members, Postgres). For how the parts connect and which script runs when: `docs/diagrams/overview/whole-app.html` and `docs/diagrams/overview/script-flow.html`

## Repo layout

- `docs/`: documents sorted into `overview/`, `editor/`, `backend/`, `dev/` (index: `docs/README.md`); new documents go in the folder for their topic and into that index.
- `apps/web`: Next.js 16 app (App Router, Turbopack, Tailwind 4). Read `apps/web/AGENTS.md`: Next.js docs for the installed version are in `apps/web/node_modules/next/dist/docs/`. Check them before writing Next.js code.
- `packages/shared`: scene types, rules and the scene-to-Yjs code, shared by the web app and the collab server (browser-safe: no `node:` imports).
- `packages/db`: the accounts database (Prisma 7 schema, migrations, role rules, seed). Needs Postgres (`docker compose up -d`) and Node 24.
- `packages/link-token`: signed collab tokens and signed internal requests (server-only: uses `node:crypto`).
- `apps/collab-server`: the online part's server (Hocuspocus; documents in SQLite, or in Postgres when `DATABASE_URL` is set). Run: `pnpm --filter @sceneroom/collab-server serve` (needs `apps/collab-server/.env`, see `.env.example`).

## Commands (run from the repo root)

- `pnpm install`: install everything
- `pnpm dev`: start dev servers through Turborepo (web app at http://localhost:3000)
- `docker compose up -d` then `pnpm --filter @sceneroom/db migrate:deploy`: start Postgres and build its tables (needed for sign-in and for the tests of `packages/db`, `apps/web` and `apps/collab-server`; setup in `docs/dev/SETUP-ACCOUNTS.md`)
- `pnpm build`, `pnpm lint`, `pnpm check-types`: run through Turborepo
- `pnpm test:e2e`: browser tests (Playwright, `apps/web/e2e/`) against the running dev server (the account tests only run when Playwright starts the dev server itself with the accounts settings in `apps/web/.env.local`; otherwise they skip). Set `PLAYWRIGHT_BROWSERS_PATH` first (see `docs/overview/DECISIONS.md`); restart the dev server after installing any dependency
- Node is pinned in `.node-version` (24, managed with fnm). pnpm is pinned in the root `package.json` via Corepack.

## How to work with the owner

- **Implement first, keep replies short.** Do not explain every tool after each step. Instead, append new tools,
  libraries and concepts to `docs/overview/WHAT-WE-USED.md` (name, version, purpose, where used) using the
  `/update-what-we-used` skill whenever something new is added. Explain in full only when asked
  ("what did we use?" or "explain X"): simple words, a Unity comparison (the owner knows Unity), a tiny example,
  caveats, why chosen vs alternatives, likely interview questions.
- **Tunable settings** the owner can adjust themselves (speeds, colours, sizes, ports, config values) are listed in
  `docs/overview/TUNING.md` with the file, our value and what it does. Add a row whenever you introduce one, and only state a
  library default after reading it in the library source or docs.
- **Research before choosing versions or APIs**: official docs and the real latest version from the npm registry. Say what is verified and what is uncertain. Record choices in `docs/overview/DECISIONS.md`.
- **Ask before** risky or machine-level actions (installing software, editing files outside the repo, force-pushing, deleting).
- **Commits**: small, clear messages, **no `Co-Authored-By` or "Generated with" lines**. Never commit secrets (`.env*` is ignored; `.env.example` is the template). Pushing is done by the owner with GitHub Desktop.
- The repo is **public**: keep personal or employer information out of committed files.

## Code practices

- TypeScript `strict`, no `any`. Shared types live in `packages/shared`.
- Validate all outside data (API input, WebSocket messages, uploads, env vars) with Zod.
- Keep scene logic as plain TypeScript functions; React components only display state and call them.
- Small focused functions and components, clear names, comments only for the non-obvious "why".
- Handle errors explicitly (clear user messages, details in logs, no empty `catch`).
- One source of truth for scene data; changes go through defined, undoable actions.
- Check permissions on the server, never trust the client. Limit upload and message sizes.
- Tests: Vitest for logic, Playwright for key flows; write a test with each bug fix.
- Run `pnpm check-types && pnpm lint` before committing.

## Risk checks

- Before changing an API route, upload, permission, deletion, retry or polling, messaging, interface controls or deployment,
  read `docs/dev/RISK-CHECKS.md` and answer its matching sections. Say which ones you checked.
- If `docs/dev/OPEN-RISKS.local.md` exists, read it too, tell the owner when a change touches an open item, and update its
  status after a fix. Never copy details of an unfixed security problem into tracked files or commit messages.

## Subagents

Helpers in `.claude/agents/`, each with its own model and tools:

- `architect` (Opus): plans big or risky changes before code is written.
- `reviewer` (Opus): looks for bugs and risks before a commit, without editing.
- `tester` (Sonnet): writes and runs tests, without changing application code.

Each run costs extra usage. Use one when the owner asks; before or after a change listed under "Risk checks", suggest it.
The main chat writes the application code.

## Diagrams

When a tool or library is added, also add its "why this and not the alternatives" row to `docs/overview/WHY-THESE-TOOLS.md` and update `docs/diagrams/overview/stack-map.svg`.

After a tool or feature is implemented and working (not after every step), draw a whiteboard-style diagram of its flow
and save it in `docs/diagrams/` (self-contained SVG or HTML), in the folder for its topic: `overview/` (whole app and
stack), `editor/` (editor features), `backend/` (online part), `dev/` (how we build and test). Add it to
`docs/diagrams/README.md`.

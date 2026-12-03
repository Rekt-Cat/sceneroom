# SceneRoom

A browser-based, real-time collaborative 3D scene editor, like Figma but for 3D environments.
Several people open the same scene and edit it together, live.

> **Status: in development.** Live at https://sceneroom.vercel.app. The editor works fully on its own in the browser;
> sharing and accounts use a free collaboration server that sleeps when idle, so the first connection after a pause can take
> about a minute. How it is deployed: `docs/backend/DEPLOYMENT-EXPLAINED.md`.

## What works today

- **The editor** (no account, no server needed): shapes, models, lights, characters and plants; modifiers; edit mode (points,
  edges, faces, extrude, bevel, loop cut and more); UV unwrapping; texture painting and baking; projects with several scenes
  and prefabs; undo and redo; import and export (`.glb`, `.sceneroom` files). Everything is saved in the browser.
- **Live collaboration:** a shared scene merges everyone's edits (Yjs); you see who is there, what they have selected and where
  their pointer is; each person has their own Undo; selecting an object holds it for everyone else.
- **Sharing and accounts:** share links (edit or view only), or sign in with GitHub, put a project online, invite people for a
  role (owner, editor, commenter, viewer) and remove them.

## Stack

TypeScript, Next.js (React), three.js via React Three Fiber, Zustand, Zod, Yjs and Hocuspocus for live sync, PostgreSQL with
Prisma (in Docker), Better Auth, Vitest and Playwright for tests, GitHub Actions. Why each tool and not its alternatives:
`docs/overview/WHY-THESE-TOOLS.md`.

**Where it runs (all on free plans):** the web app on Vercel, the collab server on Render, the database on Neon (Postgres) and
big files in a Backblaze B2 bucket.

## How the repository is organised

A pnpm and Turborepo monorepo:

| Folder                | What is in it                                                   |
| --------------------- | --------------------------------------------------------------- |
| `apps/web`            | The Next.js app: the editor, sign-in and the projects API       |
| `apps/collab-server`  | The live-sync server (Hocuspocus) and its file routes           |
| `packages/shared`     | Scene types, rules and the scene-to-Yjs code, used by both apps |
| `packages/db`         | The accounts database: Prisma schema, migrations, roles         |
| `packages/link-token` | Signed tokens for the collab server                             |
| `docs/`               | Plan, decisions, design documents, setup guides and diagrams    |

## Run it

```
pnpm install
pnpm dev                                          # the editor at http://localhost:3000 (works alone)
```

Checks, from the repository root: `pnpm check-types`, `pnpm lint`, `pnpm test` (about 1,800 unit and integration tests; the ones
that need Postgres are skipped when it is not running) and `pnpm test:e2e` (about 40 browser tests with Playwright, set up in
`docs/overview/DECISIONS.md`). GitHub Actions runs the same checks on every pull request.

The online part and accounts also need Postgres, a GitHub OAuth app and the collab server; the steps are in
`docs/dev/SETUP-ACCOUNTS.md`. Node and pnpm versions are pinned (`.node-version`, `package.json`).

## Built with AI helpers

The project is built with Claude Code, with rules the helpers must follow:

- `CLAUDE.md` and `AGENTS.md`: the project rules (structure, commands, code practices).
- `.claude/agents/`: three helpers for planning (`architect`), reviewing (`reviewer`) and testing (`tester`).
- `docs/dev/RISK-CHECKS.md`: the checklist for cost, stored data, permissions and accessibility that every change is checked
  against.

## Where to read more

- `docs/README.md`: the documents, sorted by topic (plan, decisions, design of the online part, setup guides).
- `docs/diagrams/README.md`: the diagrams. `docs/diagrams/overview/whole-app.html` shows every part and how they connect;
  `docs/diagrams/overview/script-flow.html` shows which scripts run when.

## Project goals

- Learn and demonstrate a modern full-stack web stack end to end.
- Document decisions and trade-offs as the project grows (see `docs/README.md`).

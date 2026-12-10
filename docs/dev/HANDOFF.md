# Handoff: voice calls and the connection rules (branches `feat/voice-call`, `fix/collab-origin-check`)

- date: 2026-12-09
- branch: fix/collab-origin-check
- commit: 83f24f6

Never commit, merge or push without the owner's yes. `fix/collab-origin-check` is stacked on `feat/voice-call`: merge it second.

## Next step

Ask the owner for the open decisions below, then give them the final package for `feat/voice-call` (commit message, files, what
to try by hand in `docs/backend/VOICE.md` section 6, what is unverified). After they merge it, bring main into
`fix/collab-origin-check`, re-run the collab-server tests, and run `e2e/invite.spec.ts` with accounts on.

## State

- `feat/voice-call`: steps 1 to 10, reviewer fixes, gate refactor, three-offer cap, and `c963994` (the answering wait is now
  worked out from both restart waits, 32 s). On 2026-12-10: whole Playwright suite (59 passed, 1 skipped) and `pnpm build` passed.
- `fix/collab-origin-check` (`83f24f6`, reviewed twice): refuses other web addresses, caps connections per signed-in person
  (default 10), 5 s cache for the connect-time membership check, startup checks on `ALLOWED_ORIGINS`. All checks pass,
  except `collab.spec.ts:605` (a pixel-count spec) failed once in three reruns.

## Decisions

- `docs/overview/DECISIONS.md`, two entries dated 2026-12-09. Skipped on purpose: a per-IP cap, limits on refusal logging.

## Gotchas

- A hook blocks `git reset --hard` (use a mixed reset). Run `git status` before each `git add`. Titles: 72 characters at most.
- Account browser tests need Docker (`docker compose up -d --wait`) and `PLAYWRIGHT_BROWSERS_PATH`. Test sockets need an `Origin` (`connectionTo`, `testSocket.ts`).

## Check commands

- `git status -sb`, then the commands in CLAUDE.md.

## Open questions

- Answered 2026-12-10: `8eb11a8` stays as it is, the "call is full" text stays, the Tab rule is on `fix/tab-focus` (worktree `.claude/worktrees/tab-focus`).
- Before deploying: `ALLOWED_ORIGINS` on the host must list the real web address; check the host's proxy passes `Origin`.
  After the merges: check the live site; close R8, R9 and R10 in `docs/dev/OPEN-RISKS.local.md`.

## Read first

- `docs/backend/VOICE.md`, `.catkit/runs/voice-call/review.md`, the `docs/dev/*.local.md` files. Unverified: real audio, two
  networks, Safari and Firefox, live sites, screen readers.

# Handoff: voice calls (branch `feat/voice-call`)

- date: 2026-12-09
- branch: feat/voice-call
- commit: 3bd897f
- uncommitted: session records (this note, `docs/dev/SESSIONS.md`, `docs/dev/DELTAS.md`, `docs/overview/DECISIONS.md`)

The owner commits: never commit, merge or push without their yes. Unpushed: `d829c59`, `0161fb0`, `3bd897f`.

## Next step

Get the owner's open decisions, then give them the final package (commit message, files, what to try by hand in
`docs/backend/VOICE.md` section 6, what is unverified). First run once on the final tree: the whole Playwright suite,
`pnpm build`, and `catkit:reviewer` on `0161fb0` (the last review saw an earlier S1 version).

## State

- Done: steps 1 to 10, reviewer fixes, gate refactor (`d829c59`), S1 fix with a three-offer cap (`0161fb0`), docs (`3bd897f`).
  Checked on the final tree: Vitest web 882, check-types, lint, format, quality gate, `voice.spec.ts` 6; account specs 24 passed.
- Whole Playwright suite (59 passed, 1 skipped) and `pnpm build` ran before the review fixes below.
- Review of `0161fb0` fixed in the working tree (uncommitted): answering wait is now worked out from both restart waits (32 s), three new tests in `peerLink.test.ts`. Not yet re-run: `voice.spec.ts`, the quality gate.

## Decisions

- Answering side waits 30 s after each offer; only the first three offers restart the wait (`docs/overview/DECISIONS.md`,
  2026-12-09). Rejected: a plain 20 s again (still 6 s early), failed-to-connected recovery (extra states, rare case).

## Gotchas

- A hook blocks `git reset --hard`; use a mixed reset. Run `git status` before each `git add`. Titles at most 72 characters.
- Account browser tests (all of `voice.spec.ts`) need Docker (`docker compose up -d --wait`); gate limits: 80 lines per function, 300 per file.

## Check commands

- `git status -sb`, then the commands in CLAUDE.md (PATH and `fnm exec` as in its environment notes).

## Open questions

- Owner: R8 (which web addresses may connect, with a connection cap), public wording of commit `8eb11a8`, the "call is full" text,
  the Tab rule. See `docs/dev/DELTAS.md` and the `*.local.md` files.
- After the merge: run `e2e/invite.spec.ts` with accounts on, check the live site, close R9 and R10.

## Read first

- `docs/backend/VOICE.md`, `.catkit/runs/voice-call/review.md`, `docs/dev/OPEN-RISKS.local.md`, `docs/dev/DELTAS.local.md`
- Unverified: real audio, two networks, Safari and Firefox, live sites, screen readers.

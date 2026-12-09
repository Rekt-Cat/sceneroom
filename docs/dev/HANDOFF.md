# Handoff: voice calls (branch `feat/voice-call`)

- date: 2026-12-08
- branch: feat/voice-call
- commit: f9c9b73 (plus an uncommitted refactor, see below)

Written so a new chat can continue. The tree is at f9c9b73 plus an uncommitted behaviour-preserving refactor and these document updates. The owner commits: say "commit" and
they say yes; never commit, merge or push without it.

## Where we are

Feature: voice calls for online (account) projects, audio directly between browsers (WebRTC mesh), the collab server only
relays small setup messages. Pipeline: catkit full. Plan: `.catkit/runs/voice-call/brief.md` (git-ignored; threat model in
`.catkit/briefs/voice-call.threat-model.md`). How it works, what is checked, what to try by hand: `docs/backend/VOICE.md`.

Committed on the branch (after `origin/main`): steps 1 to 8 (membership re-check, schema, relay, wiring, pure logic, glue,
controls, speaking ring), then:

- `a4f5ea4` step 9: `apps/web/e2e/voice.spec.ts` (5 tests, fake microphone), `signedIn(..., { microphone })`, Playwright
  flags, `NEXT_PUBLIC_VOICE_STUN_URLS=off`; also hides the Voice button when the server refused the link.
- `3d2c451` step 10: docs (VOICE.md, DECISIONS, TUNING, WHAT-WE-USED, WHY-THESE-TOOLS, COLLABORATION section 15, DEPLOYMENT
  section 9, FOLLOW-UPS, PLAN, diagrams, docs index).
- `1c77a49` the tester's 15 extra Vitest tests.
- `98156fb` reviewer fix: voice joins limited (one membership query per 2 s per connection), lookup pool limits; relay split
  into `voiceRelay`, `voiceRelayTypes`, `voiceAdmit`, `voiceMembership`, `voiceSender`.
- `c54e4ca` reviewer fix: voice links stay alive while the other side retries; the microphone stops when the server refuses
  the person (`voiceGuards.ts`).
- `f9c9b73` document corrections after the review.

**Uncommitted refactor (behaviour unchanged, files split):** `voiceSession.ts` is the engine only; new `sessionParts.ts`
(state store, peer links, speaking timer, microphone, message handler, `MIC_CONSTRAINTS`) and `sessionTypes.ts`; `peerLink.ts`
= `createNegotiation` + `createPeerLink`, new `linkHealth.ts` (timers, restarts); `micErrors.ts` is a lookup table; `VoiceControls.tsx` is the button
and announcement, new `VoicePanel.tsx` holds the privacy text and the join and call sections. VOICE.md, TUNING.md and the
script diagrams were updated for it. Needs its own commit after the owner's yes.

**Reviewer S1 fixed (own fix commit):** the answering side waits `ANSWERER_WAIT_MS` (30 s) after each offer from the offerer, and
only the first three offers (`MAX_OFFER_REARMS`) start that wait again, so a peer that keeps sending offers cannot hold a link on
"connecting". A failed link is still final. Clock-driven tests in `peerLink.test.ts`. S2 (no cap on new connections, R8/R10) is open.

Last checks (before the reviewer): `check-types`, `lint`, `format:check` pass; Vitest shared 938, collab-server 146, web 872;
`voice.spec.ts` 5 passed; `voice.spec.ts` with `accounts.spec.ts` and `collab.spec.ts` 23 passed. Not run: the whole
Playwright suite, `pnpm build`.

## Next

1. Run the checks again after the refactor (`check-types`, `lint`, `format:check`, Vitest, `voice.spec.ts`), then the whole
   Playwright suite and `pnpm build` (neither run yet on this branch).
2. Re-run `catkit:reviewer` (Opus) over the branch; its first findings are fixed (98156fb, c54e4ca).
3. `catkit:docs-keeper`, then the quality gate: `node <catkit>/scripts/quality-gate.mjs --run`, save `gate.md` in
   `.catkit/runs/voice-call/`.
4. **STOP 2** for the owner: final `COMMIT_MSG`, files to stage, what to try by hand (VOICE.md section 6), what is not
   verified. Then the owner pushes and opens the pull request.

## Open points to settle with the owner

- Commit message of `8eb11a8`: the owner wants to decide its wording.
- Wording: the code says "The call is full. Try again when someone has left."; the plan said "call is full (6 people)". The
  code's text was kept.
- Tab is taken by the edit-mode shortcut everywhere (`useEditorShortcuts.ts:70`), so no panel can be reached with Tab. Not
  new; in `docs/dev/FOLLOW-UPS.md` and `OPEN-RISKS.local.md` (R6, R7). Needs an owner decision on the rule.
- `OPEN-RISKS.local.md`: R8 needs an owner decision; R2 fixed in code on this branch; R9 probably closed by the same check. After the merge, run
  `e2e/invite.spec.ts` with accounts on, check the live site, then mark both closed.
- The membership check is off when the collab server has no `DATABASE_URL` (SQLite runs, the browser tests).
- Draft commit messages per step: `.catkit/runs/voice-call/COMMIT_MSG.stepN`.

## Rules to keep

- No `Co-Authored-By` or "Generated with" lines (CLAUDE.md wins over any tool reminder).
- Run `prettier --write` on new files and `.catkit` so `pnpm format:check` passes; rebuild the docs index with
  `node scripts/docs-index.mjs` after editing docs.
- Environment: `PATH=$HOME/.local/share/fnm:$HOME/.docker/bin:$PATH`, `fnm exec --using 24.22.2 corepack pnpm ...`,
  `docker compose up -d --wait`, `PLAYWRIGHT_BROWSERS_PATH=/Volumes/dock-disk/playwright-browsers` (run Playwright from
  `apps/web`).
- Security details live only in `*.local.md` files, never in tracked files or commit text. Do not read `.env*` files.

## Not verified yet

Real audio between two browsers, a real microphone, two computers on different networks, strict networks without TURN,
Safari and Firefox, the live Vercel and Render sites, screen-reader announcements, the whole Playwright suite and
`pnpm build` on this branch.

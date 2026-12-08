# Handoff

- date: 2026-12-08
- branch: feat/voice-call
- commit: f0522f9
- uncommitted: nothing (3 commits, not pushed)

## Next step

Step 9: write `apps/web/e2e/voice.spec.ts` (see Gotchas), then step 10 (docs).

## State

- Done (checked): voice steps 1 to 8 in `f979c56` (schema), `8eb11a8` (server relay, membership re-check), `f0522f9`
  (browser voice). collab-server 137 and web 865 tests, `tsc`, lint, format passed after step 8.
- Not started: step 9, step 10, then `catkit:tester`, `catkit:reviewer` (Opus), fix loop, `catkit:docs-keeper`, quality gate
  (save `gate.md`), STOP 2. The plan's step list and docs list: `.catkit/runs/voice-call/brief.md`.
- Blockers: none (Docker must run for the browser tests).

## Decisions

- Mesh audio between browsers. Rejected: LiveKit (new service, secret, free cap); kept swappable behind `VoiceEngine`.
- Signalling on its own `project:<id>` connection. Rejected: the scene connection (rebuilt on every scene-tab switch).
- Every member may talk, share-link guests may not. Max 6 people. STUN only, `turn:` refused. A lost connection ends the call.

## Gotchas

- Step 9: fake microphone flags (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`), microphone
  permission via an optional `signedIn` argument, `NEXT_PUBLIC_VOICE_STUN_URLS=off` in the dev-server env of
  `playwright.config.ts`, 45 s timeouts, `window.__sceneroom.voiceDebug()`. The test collab server has `DATABASE_URL: ""`.
- Security notes only in `docs/dev/OPEN-RISKS.local.md` (git-ignored). Run `prettier --write .catkit` after saving run files.
- Env and rules (never commit unasked, no `Co-Authored-By`): see CLAUDE.md and DECISIONS.md.

## Check commands

- `git log --oneline -4`; `pnpm check-types && pnpm lint && pnpm format:check`

## Open questions

- Unverified: real audio, two computers, strict networks, Safari and Firefox, live sites, screen readers.

## Read first

- `docs/overview/PLAN.md`, `docs/overview/DECISIONS.md`, `.catkit/runs/voice-call/brief.md`.
- `apps/collab-server/src/voiceRelay.ts`, `apps/web/src/voice/`, `packages/shared/src/voiceMessages.ts`.

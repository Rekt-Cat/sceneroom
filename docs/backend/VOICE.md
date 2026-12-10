# Voice calls (built 2026-12-08, branch `feat/voice-call`)

Members of an online project can talk to each other while they edit. This page says how it works, what it costs, what is
checked on the server, and what still has to be tried by hand. The plan it was built from is in `DECISIONS.md` ("Voice calls").

## 1. What a person sees

- Only in an **online project opened with an account** (`/p/<id>?online=account`). A person who opened a share link has no
  account, and a person the server refused ("Link not accepted") is not a member: neither sees the **Voice** button.
- Every member may join, speak and listen, whatever their role (owner, editor, commenter, viewer). Talking is not editing.
- **Voice** in the top bar opens a small panel with one line of text and a **Join voice** button. The microphone is asked for
  only after that click. Then: a list of the people in the call (talking, muted, connecting, could not connect), **Mute** and
  **Leave**. A speaking ring and a headset mark also show on the people list at the top, for the people who are in the call themselves (the list that says who is in the call comes from the call).
- The line people read before joining: _"Voice goes directly between the browsers in the call, not through our server. The
  others in the call can see your internet (IP) address. Nothing is recorded."_
- Up to **6 people** in one call (`VOICE_MAX_PEOPLE`, 2 to 12). The 7th sees "The call is full. Try again when someone has left."
- The same person in a second tab is refused. A lost connection ends the call with a notice; the person presses Join again.
- Escape closes the panel and puts the focus back on the Voice button.

## 2. How it works, in plain words

Unity comparison: a voice call is like a small multiplayer game where **every player connects to every other player
directly** (a "mesh"), and the game server only introduces them and does not carry the sound.

1. **Join.** The browser opens its **own** connection to the collab server for the document `project:<projectId>` (the scene
   connection is rebuilt whenever the scene tab changes, so voice cannot share it). That document is empty and never written.
   Hocuspocus "stateless messages" carry our voice messages.
2. **The server is a switchboard.** `apps/collab-server/src/voiceRelay.ts` keeps the call list in memory, sends `joined` to the
   new person (who is already in the call), `peer-joined` to the others, and forwards each `signal` message to exactly one
   other person. It makes a fresh peer id per join, so account ids never reach other people.
3. **Introductions (signalling).** The later joiner makes an _offer_ to everyone already in the call; they only _answer_
   (the server orders the joins, so two people never offer to each other at once). Each side also sends _ICE candidates_:
   possible network addresses to try. These are the small messages the server relays.
4. **STUN.** To learn its own public address, each browser asks a STUN server (default Cloudflare,
   `stun:stun.cloudflare.com:3478`, free, no account). STUN sees each joiner's IP address and nothing else.
5. **Sound.** When a link is up, audio (Opus, about 30 to 50 kbit/s per stream: an estimate, not measured) goes straight from
   browser to browser. It never touches our servers, so it costs us no bandwidth.
6. **Mute** sets `track.enabled = false` on the microphone track (no new negotiation) and tells the others so their list says
   "muted". **Leave**, closing the tab, losing the connection, the project going offline, or the server refusing this person (removed, or the link no longer works)
   stops every track and timer, even when the panel is no longer shown.

**No TURN.** A TURN server would carry the audio when two browsers cannot reach each other (strict company networks). That
would send people's audio through a server we pay for, so it is **not** used, and a `turn:` address in the setting is
refused. On such a network a link fails and the list says "could not connect to <name>. Your network or theirs may block
direct audio." A link fails on ICE `failed` or after 20 s without connecting; the person who offered retries twice (after
2 s, then 6 s) and then stops. The other side waits 32 s after each offer from the offerer before it shows the link as failed, so it is still
there for the second retry; only the first three offers start that wait again, so a peer that keeps sending offers cannot
hold a link on "connecting". A failed link stays failed.

**Why a mesh has a limit.** With N people each browser uploads N-1 streams and there are N(N-1)/2 links: 6 people is 5
uploads each and 15 links. A media server (LiveKit and similar) carries one upload per person, so it is the later route for
bigger calls; the browser code is behind a small interface (`voiceEngine.ts`) so one could replace the mesh.

## 3. Where the code is

| Part                                | Files                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Messages (Zod, browser-safe)        | `packages/shared/src/voiceMessages.ts`                                                                                                                                                                                                                                                                                                                                        |
| Server relay and its limits         | `apps/collab-server/src/voiceRelay.ts` (types in `voiceRelayTypes.ts`, join checks in `voiceAdmit.ts` and `voiceMembership.ts`, sending in `voiceSender.ts`, rate limit in `tokenBucket.ts`), wired in `createServer.ts` (hooks `connected` and `onStateless`), setting in `config.ts`                                                                                        |
| Membership re-check (see section 4) | `apps/collab-server/src/memberLookup.ts`                                                                                                                                                                                                                                                                                                                                      |
| Pure browser logic (Vitest)         | `apps/web/src/voice/`: `voiceEngine` (interface), `voiceConfig` (STUN setting), `mesh` (who offers, retry waits), `speaking`, `micErrors` (error lookup table), `voiceGuards`, `voiceStore`, `voiceMarks`                                                                                                                                                                     |
| Browser glue (browser tests)        | `voiceSignal` (the connection), `peerLink` (negotiation, one RTCPeerConnection per person), `linkHealth` (give-up and restart timers; the answering side waits 32 s, longer than the offerer's slowest retry gap), `voiceSession` (the engine only), `sessionParts` (state store, peer links, speaking timer, microphone, message handler), `sessionTypes`, `voiceController` |
| Screen                              | `components/viewport/VoiceControls.tsx` (the button and the announcement), `VoicePanel.tsx` (privacy text, join and call sections), `PresenceBar.tsx` (speaking ring, headset)                                                                                                                                                                                                |
| Tests                               | Vitest in each package; `apps/web/e2e/voice.spec.ts` (two windows, fake microphone)                                                                                                                                                                                                                                                                                           |

The speaking ring travels in the existing presence record (an optional `voice` field, read with Zod, never saved).

## 4. What the server checks (permissions)

Every check is on the server; the page hiding a button is only a courtesy.

1. **Connect:** the signed token (name, signature, expiry, project, link generation). For an account token the server also
   **re-reads the person's membership** from Postgres (when `DATABASE_URL` is set) and uses the _current_ role: a removed
   member is refused, a demoted one is read-only. This was added in the same branch because a removed member's old token
   would otherwise still open a voice connection. File requests use the same lookup with a 5 s cache.
2. **When a voice connection opens** (`voiceRelay.ts`, `opened`): the document must be a `project:` one and the token must
   carry a user id (a share-link token has none, so guests cannot use voice), else it is closed at once (4403). A person may
   hold at most 3 voice connections, and a connection that has not joined within 10 s is closed. A `project:` document is
   read-only for everyone: it carries voice messages only.
   **Per message** (in this order): size (16 KiB) → rate → parse (JSON, then Zod) → by type: `join` (see 3), `signal` (sender joined, target joined in the same
   project and not the sender; the server sets `from`), `mute`, `leave`.
3. **At a join the membership is read again** (when `DATABASE_URL` is set), because a token can be older than a removal:
   a removed member is refused and closed (4403). This is a database query, so it is limited: a person already in the call
   repeating `join` costs nothing (they get the list again), and a person not in the call may cause a query only once every
   2 s per connection (`VOICE_JOIN_CHECK_GAP_MS`); faster joins are dropped and count towards the 200 below. The query pool
   (3 connections) gives up after 5 s, and then the person is refused.
4. **Flooding:** two buckets per connection (100 messages burst at 20/s; 128 KiB burst at 16 KiB/s). A dropped message is
   counted; after 200 drops the voice connection is closed with code 4429. The scene connection is not affected.
5. **Removal:** removing a member disconnects them at once (4403) and the others get `peer-left`.
6. **Not checked mid-call:** a demotion or an expired token does not end a call already running (tokens are checked at
   connect). Voice is not an edit, so this was accepted.

Logs never contain SDP, candidates or names.

## 5. What is stored, and what it costs

- **Stored:** nothing. No table, no file, no recording. The call list is in the collab server's memory; a test proves no row
  is written for `project:<id>`.
- **Our cost:** audio does not pass through us. Signalling is a few hundred small messages when a call starts. Per Join: one
  token request (Vercel), two membership queries (Neon: one when the voice connection opens, one at the join; the scene
  connection also reads membership once at its own connect) and, for the first voice connection of a project after a
  restart, one document load (Neon).
  A hostile member can send at most about 16 KiB/s before being closed. One collab-server instance is assumed (the call list
  is per process).
- **Outside dependency:** the STUN server (free; Cloudflare). If it is down, two people on one network still connect, others
  may not. The setting `NEXT_PUBLIC_VOICE_STUN_URLS` changes it (`off` for none, used by the browser tests).

## 6. Not verified: check by hand

The browser tests use Chromium's made-up microphone (a beep) and no STUN server on one machine. They prove the plumbing,
not the real world. Still to try:

- [ ] A real microphone and speakers, and echo (headphones or not).
- [ ] Two computers on different networks (home and phone hotspot).
- [ ] A strict network: the expected message appears, nobody crashes.
- [ ] Safari and Firefox (Safari may block playback until a click: "Click to turn sound on").
- [ ] Bluetooth headsets, unplugging a microphone during a call.
- [ ] The real permission prompt, and a blocked microphone.
- [ ] A screen reader (the panel announces joins and notices; "X is talking" is deliberately not announced).
- [ ] The live Vercel and Render sites (needs `wss://` for the collab address, see `DEPLOYMENT.md`).
- [ ] After the first week live: Render and Neon usage.

## 7. Known limits and follow-ups

Listed in `docs/dev/FOLLOW-UPS.md`: TURN (only if strict networks matter and the cost is agreed), a microphone picker, a mute
shortcut, sharing the scene socket, a shared call list for several collab-server instances, a media-server engine for bigger
calls. The settings are in `TUNING.md` ("Voice calls").

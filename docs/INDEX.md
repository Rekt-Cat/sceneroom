# Docs index

Made by `node scripts/docs-index.mjs`; do not edit. Find the heading here, then read that part of the file only.

## docs/README.md (14 lines)

- 1: Docs

## docs/backend/ACCOUNTS.md (123 lines)

- 1: Accounts, members and the database (step M8 of the online part)
  - 7: 1. What this step adds, in plain words
  - 22: 2. The tools, and why (versions looked up 2026-11-23)
  - 37: 3. Data (Postgres, through Prisma)
  - 57: 4. Roles
  - 69: 5. How a person gets into a project (the flows)
  - 89: 6. What changes where
  - 101: 7. Build order inside M8 (each part tested before the next)
  - 112: 8. Risks and open points, stated plainly

## docs/backend/COLLABORATION.md (309 lines)

- 1: Collaboration and the online part: design
  - 8: 1. What we are building, in plain words
  - 21: 2. The big idea: a shared document that merges by itself
  - 43: 3. The pieces
  - 63: 4. What lives in the shared document, and what does not
  - 107: 5. How the editor talks to the document
  - 123: 6. Big files: meshes, models and pictures
  - 140: 7. Two people editing the same mesh
    - 153: Selection locks (owner's design, 2026-11-24; built 2026-11-24)
  - 188: 8. Undo with several people
  - 202: 9. Who may do what
  - 224: 10. Staying local-first
  - 233: 11. Build order (each step is demonstrable and tested)
  - 249: 12. Risks and open questions, stated plainly
  - 266: 13. Versions looked up on 2026-11-21 (npm registry)
  - 279: 14. Scaling path: what we would add, and when (not built)
  - 302: 15. Voice calls (built 2026-12-08; not part of M1 to M9)

## docs/backend/DEPLOYMENT-EXPLAINED.md (74 lines)

- 1: Going live, explained
  - 7: The idea
  - 23: What we did, in order
  - 38: How the pieces trust each other
  - 46: Where the secrets are
  - 58: How to check it is healthy
  - 66: State on 25 November 2026

## docs/backend/DEPLOYMENT.md (158 lines)

- 1: Deployment (step M9): where each part runs, and what has to be decided
  - 9: 1. The pieces and where they go
  - 19: 2. What is prepared (built and checked 2026-11-24 and 2026-11-25)
  - 40: 3. The collab server on a free host: what the research found (2026-11-25; check live pages before relying on any number)
  - 89: 4. Where the big files go: the alternatives, and AWS
  - 104: 5. Decisions, and what is still open
  - 114: 6. The order of work
  - 127: 7. Things that can go wrong, stated now
  - 143: 8. Regions (the owner's users are in India)
  - 147: 9. Voice calls: what they add to the deployment (2026-12-08)

## docs/backend/LOGIN-PAGE.md (94 lines)

- 1: The login page (front door before the home screen)
  - 6: 1. What a visitor sees
  - 20: 2. A front door, not a lock
  - 26: 3. How it works
  - 52: 4. Emergency switch
  - 57: 5. Adding another provider (for example Google)
  - 74: 6. Risks
  - 85: 7. Tests

## docs/backend/VOICE.md (127 lines)

- 1: Voice calls (built 2026-12-08, branch `feat/voice-call`)
  - 6: 1. What a person sees
  - 20: 2. How it works, in plain words
  - 54: 3. Where the code is
  - 68: 4. What the server checks (permissions)
  - 95: 5. What is stored, and what it costs
  - 108: 6. Not verified: check by hand
  - 123: 7. Known limits and follow-ups

## docs/dev/DELTAS.md (9 lines)

- 1: Deltas

## docs/dev/FOLLOW-UPS.md (17 lines)

- 1: Follow-ups

## docs/dev/HANDOFF.md (46 lines)

- 1: Handoff: voice calls (branch `feat/voice-call`)
  - 10: Next step
  - 16: State
  - 23: Decisions
  - 28: Gotchas
  - 33: Check commands
  - 37: Open questions
  - 43: Read first

## docs/dev/LEAKED-SECRET.md (39 lines)

- 1: A secret was leaked or may have been
  - 9: 1. Stop the damage (do this first)
  - 27: 2. Clean up (only after step 1)
  - 35: 3. Make sure it cannot happen again

## docs/dev/RISK-CHECKS.md (80 lines)

- 1: Risk checks: cost, data, access, accessibility
  - 10: Which sections to run
  - 23: 1. Cost, limits and runaway work
  - 34: 2. Stored data
  - 42: 3. Permissions
  - 49: 4. Accessibility
  - 56: 5. Messages to people
  - 61: 6. Secrets, confidential data and supply chain
  - 74: How to check

## docs/dev/SESSIONS.md (7 lines)

- 1: Sessions

## docs/dev/SETUP-ACCOUNTS.md (72 lines)

- 1: Setting up accounts: Docker Desktop and a GitHub app
  - 6: 1. Docker Desktop (runs Postgres)
  - 16: 2. A GitHub OAuth app (the login)
    - 41: Adding another sign-in provider later (checklist, for example Google)
  - 50: 3. Starting everything

## docs/dev/SETUP-DEPLOYMENT.md (122 lines)

- 1: Setting up the deployment: accounts you create, and where the settings go
  - 10: 0. Regions (users in India)
  - 17: 1. Backblaze B2 (the big files)
  - 36: 2. Neon (Postgres)
  - 58: 3. GitHub sign-in for the live site
  - 70: 4. Render (the collab server)
  - 85: 5. Vercel (the web app)
  - 102: 6. The checks (together)
  - 112: Where each secret lives (so none is lost)

## docs/dev/SETUP-SECOND-PC.md (105 lines)

- 1: Set up on another computer
  - 9: 1. Install the tools (once per computer)
  - 19: 2. Get the code
  - 28: 3. Install and run
  - 39: Browser tests (optional)
  - 52: 4. Environment files
  - 62: Daily routine
  - 67: Note on Claude Code
  - 73: Windows

## docs/diagrams/README.md (12 lines)

- 1: Diagrams

## docs/editor/ADVANCED-EDITING.md (148 lines)

- 1: Advanced 3D editing: plan
  - 9: Where we are now
  - 17: Three ways to change a shape (and why the order matters)
  - 28: The foundation (decide before building the heavy tools)
  - 48: The tools, in the order we would build them
    - 50: A. Deformers (modifier stack): the "bending" part
    - 60: B. Environment-building tools (useful early, need little new data)
    - 68: C. Edit mode (modelling)
    - 79: D. Sculpt mode
    - 88: E. Characters and creatures
    - 98: F. Materials, surfaces and viewing aids for all of the above
  - 114: Proposed order
  - 129: Risks to keep in mind
  - 138: Still to research (nothing below is verified)

## docs/editor/ASSETS-AND-IMPORT.md (99 lines)

- 1: Importing assets and models: plan
  - 6: What the user should be able to do
  - 14: Formats
  - 27: How an imported model fits into our scene
  - 39: Where the files live
  - 51: Safety and limits (files from outside are untrusted)
  - 62: The Assets panel
  - 70: Where to get test models (free, check the licence of each file)
  - 76: Suggested order
  - 90: Still to research (nothing below is verified)

## docs/editor/SCENE-FILE-FORMAT.md (87 lines)

- 1: The SceneRoom file (`.sceneroom`)
  - 9: Layout
  - 34: Editable meshes in the file
  - 71: Rules when opening (the file is outside data)
  - 84: Changing the format later

## docs/editor/UVS-AND-SEAMS.md (94 lines)

- 1: Plan: UVs, seams and difference-based undo (Phase 13, step 8)
  - 5: What it is, in plain words
  - 13: What the owner will see (beginner first: three controls, the rest folded away)
  - 23: How it is stored
  - 30: How it is computed (pure functions in `packages/shared`, each with tests)
  - 38: What other tools do with UVs (the hidden cost)
  - 54: Difference-based undo (step 8b, shared with sculpting)
  - 63: Order of work (each step ends with tests, docs and a browser check)
  - 75: Risks and unknowns (said honestly)
  - 82: Decisions for the owner before building
  - 90: Out of scope for now

## docs/lessons/README.md (14 lines)

- 1: Lessons

## docs/overview/DECISIONS.md (1356 lines)

- 1: Decisions
  - 5: 2026-11-11: Node 24 LTS, not Node 23
  - 10: 2026-11-11: pnpm 12.18.0 pinned through Corepack
  - 14: 2026-11-11: TypeScript 5.9.3 (not 7.x)
  - 19: 2026-11-11: Monorepo layout: `apps/*` and `packages/*`
  - 24: 2026-11-11: Next.js "Cache Components" off
  - 28: 2026-11-11: Workspace packages need no `transpilePackages`
  - 32: 2026-11-11: Prisma 7.x planned (Phase 6)
  - 36: 2026-11-11: CI uses `corepack enable`, not `pnpm/action-setup`
  - 41: 2026-11-11: Prettier with default settings
  - 45: 2026-11-11: `check-types` runs `next typegen` first
  - 52: 2026-11-11: Public GitHub repo under a personal account
  - 56: 2026-11-13: 3D viewport is a client-only component
  - 62: 2026-11-13: Three.js stack versions
  - 68: 2026-11-13: Hosting the web app on Vercel (Hobby plan)
  - 79: 2026-11-13: Scene data shape (Phase 2)
  - 88: 2026-11-13: Scene logic as pure functions, store as a thin wrapper
  - 94: 2026-11-13: Pre-push hook runs the four checks (Husky 9.1.7)
  - 106: 2026-11-13: Gizmo writes to the store on mouse up, not every frame
  - 114: 2026-11-13: Snapping off by default, Shift flips it
  - 120: 2026-11-13: Camera mouse mapping: left pans, Shift + left rotates
  - 127: 2026-11-13: Shift pressed mid-drag now switches pan/rotate (CameraModifierSwitch)
  - 143: 2026-11-13: Right-drag rotates the camera
  - 149: 2026-11-13: Object actions (add, duplicate, delete, rename)
  - 158: 2026-11-13: Planes are drawn on both sides
  - 164: 2026-11-13: Duplicates are numbered, not "copy"
  - 171: 2026-11-13: Multi-select (Shift + click, Ctrl/Cmd + drag box, group gizmo)
  - 188: 2026-11-13: Hierarchy panel first, re-parenting later; plain Tailwind instead of shadcn/ui for now
  - 201: 2026-11-13: New editor look: docked panels, Add menu, tool dock
  - 215: 2026-11-13: Inspector fields
  - 227: 2026-11-13: Undo / redo as snapshots with labels
  - 241: 2026-11-13: Resizable panels and dragging values (Unity-style)
  - 252: 2026-11-13: Re-parenting (drag in the scene list, Parent list in the Inspector)
  - 268: 2026-11-13: Add menu fits the panel width
  - 273: 2026-11-13: Locking objects
  - 286: 2026-11-13: Move-gizmo arrow direction fixed; Add menu sits under the Add button
  - 295: 2026-11-13: Proposed: advanced editing roadmap (deformers first)
  - 306: 2026-11-13: Proposed: importing outside models and assets
  - 318: 2026-11-13: Materials start with roughness and metalness
  - 329: 2026-11-13: Convention: every changeable value has a reset button
  - 336: 2026-11-13: Colour picker uses the browser's own chooser
  - 344: 2026-11-13: Proposed: "Surface and shading" step, and a `material` section in the scene data
  - 354: 2026-11-13: Model import, step 1 (import a GLB)
  - 372: 2026-11-13: Linked scale switch
  - 383: 2026-11-13: Autosave in the browser (IndexedDB)
  - 397: 2026-11-13: Copy, cut, paste and the right-click menu; range selection in the list
  - 409: 2026-11-13: Cut marks, paste moves; where a paste goes (replaces the cut rules above)
  - 423: 2026-11-13: Taking an object out of its parent by dragging; space between rows
  - 432: 2026-11-14: Order of siblings, and dropping between rows
  - 446: Assets panel (2026-11-14)
  - 456: Surface and shading (2026-11-14)
  - 470: Lights (2026-11-14)
  - 483: Shadow fixes (2026-11-14)
  - 494: Environment (2026-11-14)
  - 506: Build the 3D editing tools before multiplayer (2026-11-14)
  - 515: Modifiers, step 1: segments, bend, twist, taper (2026-11-14)
  - 528: Modifiers, step 2: stretch, noise, mirror, array (2026-11-14)
  - 540: Save and open scene files (2026-11-14)
  - 553: Export to GLB (2026-11-14)
  - 562: Editable meshes, step 1: the foundation (2026-11-14)
  - 578: Edit mode, step 1: select and move points (2026-11-14)
  - 593: Edit mode, step 2: turn, scale, delete, extrude, select faces (2026-11-14)
  - 604: Plant generator, step 1: trees, pines, bushes and forests (2026-11-14)
  - 620: My plants and Randomise (2026-11-14)
  - 630: Characters, step 1: a skeleton you can pose, NPCs and crowds (2026-11-14)
  - 647: Product direction: friendly AND professional (2026-11-14)
  - 667: Project structure: projects, scenes and components (2026-11-16)
  - 680: Modelling gaps added to the plan (2026-11-16)
  - 688: 2026-11-16: Phase 5b step 1, a project with several scenes (built)
  - 702: 2026-11-16: Phase 5b step 2, the file is a project (built)
  - 713: 2026-11-16: Project-wide assets and prefabs (Phase 5b step 3, first version)
  - 726: 2026-11-16: Topology layer, edge and face selection, edge loops (Phase 13, steps 3 and 4)
  - 741: 2026-11-16: Four-view peek (hold Space), design only
  - 757: 2026-11-16: Flying the camera (hold right-click and press W A S D)
  - 768: 2026-11-16: X-ray in edit mode
  - 775: 2026-11-16: Extrude settings in edit mode
  - 784: 2026-11-16: Loop cut (Phase 13, step 5)
  - 795: 2026-11-16: Inset, and extruding inwards
  - 805: 2026-11-16: Smooth (subdivision) modifier
  - 814: 2026-11-16: Edge creases
  - 824: 2026-11-17: Four-view peek, built
  - 838: Bevel (edit mode, B)
  - 846: Edge extrude and the live depth slice of the big side view
  - 851: Thicken (Solidify) modifier
  - 859: Project overview (Phase 5b step 4, first part)
  - 865: Project home screen (planned 2026-11-17)
  - 874: Project home screen: how the local part was built
  - 884: Fix-up tools: Merge, Weld, Flip, Fill hole, Bridge
  - 899: Selection tools and Divide faces
  - 908: Four-view leftovers closed
  - 914: UVs and seams: plan written (2026-11-18)
  - 918: UVs, sub-step 1: the checker view and UV data
  - 926: UVs, sub-step 2: seams
  - 933: UVs, sub-step 3: Unwrap, packing and the UV window
  - 941: UVs, sub-step 4: Unwrap along seams (conformal) and the stretch view
  - 951: UVs, sub-step 5: the tools keep the map
  - 959: End-to-end tests with Playwright (2026-11-18)
  - 969: What the first browser tests found (2026-11-18)
  - 984: Polish, CI and the person scenario (2026-11-18)
  - 991: Hide and show (2026-11-20)
  - 998: Texture painting (first slice)
  - 1010: Baking (first slice: normal map)
  - 1021: Online part: collaboration first, designed before built (2026-11-21)
  - 1030: Collab server (step M2, built 2026-11-21)
  - 1041: Editor sync layer (step M3, built 2026-11-21)
  - 1054: Files online (step M4, built 2026-11-23)
  - 1068: Per-person Undo and the edit lock (step M5, built 2026-11-23)
  - 1079: Presence (step M6, built 2026-11-23)
  - 1090: Share button and links (step M7, built 2026-11-23)
  - 1101: Accounts: design and tool choices (step M8, designed 2026-11-23, not built yet)
  - 1110: 2026-11-23: Accounts step M8a built (database package)
  - 1121: 2026-11-24: Accounts step M8b built (sign in with GitHub)
  - 1131: 2026-11-24: Accounts step M8c built (projects and members API)
  - 1143: 2026-11-24: Accounts step M8d built (signed tokens, online with your account)
  - 1155: 2026-11-24: Accounts step M8e built (invitations, dashboard, live disconnect)
  - 1167: 2026-11-24: Accounts step M8f built (documents in Postgres)
  - 1177: 2026-11-24: Selection locks built
  - 1189: 2026-11-24: Postgres tests skip when the database is off; docs and diagrams refreshed
  - 1195: 2026-11-24: Deployment (M9) prepared, not decided
  - 1202: 2026-11-25: Deployment: free host that sleeps, open sign-in, files in a bucket
  - 1211: 2026-11-25: Deployment choices made: Render (free) and Backblaze B2
  - 1219: 2026-11-25: Neon database set up
  - 1226: 2026-11-25: The build generates the Prisma client (Vercel deploy failure)
  - 1232: 2026-11-25: Deployed
  - 1240: 2026-11-25: Vercel functions moved to Singapore
  - 1245: 2026-11-26: Other people's changes: no vanishing, and smooth movement
  - 1254: 2026-11-30: Claude Code subagents for planning, review and tests
  - 1263: 2026-12-02: A login page before the home screen
  - 1274: 2026-12-02: Secret scan, Git rules and CI hardening (branch `chore/harden-secrets-and-ci`)
  - 1284: 2026-12-03: Account and login browser tests in GitHub CI
  - 1293: 2026-12-08: Voice calls between members (branch `feat/voice-call`)
  - 1315: 2026-12-09: How long the answering side of a voice link waits (branch `feat/voice-call`)
  - 1328: 2026-12-09: Who may open a collab connection (branch `fix/collab-origin-check`)

## docs/overview/LEARNING-ROADMAP.md (435 lines)

- 1: Learning roadmap: understand every script
  - 6: Before every session and every step
  - 13: What each session contains
  - 17: Sessions (296 scripts)
  - 23: Stage 1: startup
    - 25: Session 1: What runs when the site opens (9)
  - 37: Stage 2: scene model (shared)
    - 39: Session 2: The scene (8)
    - 50: Session 3: Changing it (8)
    - 61: Session 4: Projects and files (8)
    - 72: Session 5: Viewing and sharing (8)
  - 83: Stage 3: state and saving
    - 85: Session 6: Main stores (5)
    - 93: Session 7: Small stores (9)
    - 105: Session 8: Saving (9)
    - 117: Session 9: Import, export, home screen (13)
  - 133: Stage 4: the editor screen
    - 135: Session 10: Shell and canvas (11)
    - 149: Session 11: Drawing objects (12)
    - 164: Session 12: Selecting and moving (12)
    - 179: Session 13: Camera and views (15)
    - 197: Session 14: Hierarchy, menus, shortcuts (9)
    - 209: Session 15: Inspector (9)
    - 221: Session 16: Generator and modifier panels (3)
    - 227: Session 17: Assets panel (10)
  - 240: Stage 5: collaboration
    - 242: Session 18: Core sync (7)
    - 252: Session 19: Other people (11)
    - 266: Session 20: Who may join (13)
    - 282: Session 21: Collab server core (11)
    - 296: Session 22: Server routes and files (11)
  - 310: Stage 6: accounts
    - 312: Session 23: Database (8)
    - 323: Session 24: Server logic (11)
    - 337: Session 25: API routes (11)
  - 351: Stage 7: mesh tools
    - 353: Session 26: Mesh data (7)
    - 363: Session 27: Edit mode (11)
    - 377: Session 28: Edit operations (6)
    - 386: Session 29: Cuts and extrudes (9)
    - 398: Session 30: Reshaping (5)
    - 406: Session 31: UVs, painting, baking (13)
    - 422: Session 32: Plants and characters (4)
  - 429: Stage 8: tests, builds, CI, deployment
  - 433: Stage 9: mock interview

## docs/overview/PLAN.md (281 lines)

- 1: Plan
  - 3: Current status
  - 33: Goal
  - 38: Product principles: easy by default, deep on demand
  - 47: Product structure: projects, scenes and components
  - 57: Stack
  - 63: Phases
    - 65: Phase 0: Foundation
    - 77: Phase 1: 3D viewport
    - 85: Phase 2: Scene model and editing tools
    - 93: Phase 3: Editor panels and undo/redo
    - 104: Phase 4: Lights, materials, environment
    - 113: Phase 5: Import/export and local save
    - 124: Phase 5b: Projects and scenes (local first; next, before the edit tools continue)
    - 134: Phase 5c: Project home (the screen before a project opens)
    - 171: Phase 6: Docker, database, project backend
    - 177: Phase 7: Real-time collaboration
    - 186: Phase 8: Accounts, sharing, uploads
    - 191: Phase 9: Testing, CI/CD, deployment
    - 199: Phase 10: Polish and extras
    - 203: Phase 11: Deformers (can move earlier, right after Phase 5)
    - 211: Phase 12: Environment-building tools
    - 219: Phase 13: Edit mode (modelling)
    - 236: Phase 14: Sculpting
    - 240: Phase 15: Characters and creatures
    - 245: Phase 16: Usability and professional workflow (runs alongside every phase)
  - 274: Milestones

## docs/overview/TUNING.md (862 lines)

- 1: Things you can tune yourself
  - 6: How to try a change
  - 16: The 3D viewport
    - 20: Camera and background
    - 28: Camera controls (how dragging feels)
    - 48: Lights
    - 56: The scene objects (cube and others)
    - 68: Gizmo, snapping and shortcuts
    - 82: Adding, duplicating and deleting objects
    - 90: Selecting several objects
    - 102: The grid
    - 116: The FPS counter
  - 121: Editor look (panels, colours, sizes)
  - 135: Resizable panels and dragging values
  - 146: Right-click menu, copy / cut / paste and selecting in the list
  - 156: Linked scale
  - 164: Saving in the browser (autosave)
  - 174: Importing models
  - 189: Reset buttons (the starting values)
  - 201: Materials (roughness and metalness)
  - 213: Surface and shading (glow, opacity, sides, shadows)
  - 231: Lights
  - 251: Scene settings (background, reflections, fog, base lighting)
  - 270: Shape: segments and modifiers (bend, twist, taper)
  - 291: Saving and opening scene files
  - 303: Exporting a GLB
  - 312: Editable meshes
  - 321: Edit mode (points)
  - 347: Plants (trees, pines, bushes)
  - 379: Characters (people and NPCs)
  - 402: Locking objects
  - 410: Putting things in order (drag in the scene list)
  - 420: Parents and children
  - 428: Undo and redo
  - 435: Inspector fields
  - 447: The page around the viewport
  - 455: Flying the camera (hold right-click, W A S D Q E)
  - 465: X-ray (edit mode)
  - 473: Extrude settings (edit mode)
  - 483: Four views (hold Space)
  - 495: Edge creases
  - 505: Smooth (subdivision modifier)
  - 512: Thicken (Solidify modifier)
  - 520: Inset (edit mode)
  - 528: Loop cut
  - 538: Bevel
  - 547: Zoom to an object (double-click in the scene list, F)
  - 555: Projects and scenes
  - 568: Project settings
  - 579: Collab server
  - 598: Online editing (the browser side)
  - 616: Keeping this file up to date
  - 621: Colour choices
  - 629: Project home screen
  - 639: Fix-up tools (Merge, Weld, Flip, Fill hole, Bridge)
  - 646: Selection tools and Divide
  - 657: Four-view peek
  - 664: UV checker
  - 672: Seams
  - 679: Unwrap
  - 691: Unwrap along seams
  - 698: Outline
  - 704: End-to-end tests
  - 713: Messages over the 3D view
  - 719: Difference-based undo
  - 728: Simplify
  - 736: Painting
  - 747: Baking
  - 758: Projects and members API (`apps/web/src/server/limits.ts`)
  - 766: Collab tokens from the web app
  - 773: Invitations, members and disconnecting
  - 786: Selection locks
  - 795: Free-host deployment (step M9)
  - 804: Other people's changes on screen
  - 810: Claude Code subagents
  - 818: The login page (2026-12-02)
  - 829: Browser tests in GitHub CI (2026-12-03)
  - 836: Voice calls (2026-12-08; read in the code, explained in `docs/backend/VOICE.md`)

## docs/overview/WHAT-WE-USED.md (294 lines)

- 1: What we used
  - 9: Tools on the machine
  - 22: Repo and project structure
  - 33: Libraries and frameworks
  - 54: Settings we changed
  - 147: Not used yet (planned): see docs/PLAN or the plan file
  - 159: Accounts database (step M8a, built 2026-11-23)
  - 170: Sign-in (step M8b, built 2026-11-24)
  - 179: Projects and members API (step M8c, built 2026-11-24)
  - 189: Signed collab tokens and online with your account (step M8d, built 2026-11-24)
  - 201: Invitations, dashboard and live disconnect (step M8e, built 2026-11-24)
  - 216: Documents in Postgres (step M8f, built 2026-11-24)
  - 227: Selection locks (built 2026-11-24)
  - 238: Deployment preparation (step M9, 2026-11-24)
  - 246: Files in a bucket and a free sleeping host (step M9, 2026-11-25)
  - 258: Other people's changes on screen (2026-11-26)
  - 263: Claude Code subagents (2026-11-30)
  - 267: The login page (2026-12-02)
  - 275: Secret scan, Git rules and CI hardening (2026-12-02)
  - 283: Docs index (2026-12-07)
  - 287: Voice calls (2026-12-08)

## docs/overview/WHY-THESE-TOOLS.md (93 lines)

- 1: Why these tools and not the others
  - 12: 1. The editor (browser side)
  - 28: 2. Code, tests and tooling
  - 44: 3. The online part (built; live since 2026-11-25)
  - 66: 4. Why not just one "do everything" product?
  - 79: 5. Questions an interviewer may ask, with short answers

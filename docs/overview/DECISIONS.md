# Decisions

Short records of choices and why. Newest at the bottom.

## 2026-11-11: Node 24 LTS, not Node 23

Node 23 is end-of-life (nodejs.org releases page). Node 24 and 26 are both LTS; 24 chosen for wider ecosystem testing.
Switching later is one `fnm` command plus editing `.node-version`.

## 2026-11-11: pnpm 12.18.0 pinned through Corepack

Pinned in the root `package.json` `packageManager` field so every machine uses the same version. Verified that Corepack honors it.

## 2026-11-11: TypeScript 5.9.3 (not 7.x)

`typescript-eslint` 8.72.2 declares support for `typescript >=4.8.4 <6.1.0`, so TypeScript 7.0.2 is outside its range.
Revisit when typescript-eslint supports 7.

## 2026-11-11: Monorepo layout: `apps/*` and `packages/*`

`apps/` holds things that run, `packages/` holds shared code. Turborepo docs use this convention.
Repo root is `MyProg/sceneroom` (not `MyProg`) so other projects stay out of this history.

## 2026-11-11: Next.js "Cache Components" off

`create-next-app --yes` enabled `cacheComponents` and `partialPrefetching`. Removed: extra caching rules not needed for a client-heavy 3D editor.

## 2026-11-11: Workspace packages need no `transpilePackages`

Bundled Next.js docs say Turbopack transpiles monorepo workspace packages automatically.

## 2026-11-11: Prisma 7.x planned (Phase 6)

npm's `latest` tag for Prisma is a release candidate (8.0.0-rc.x). Use the stable 7.x line until 8 is stable.

## 2026-11-11: CI uses `corepack enable`, not `pnpm/action-setup`

Same mechanism as local setup, one less third-party action. Not verified whether `pnpm/action-setup` v6 reads the `packageManager` field.
Actions use major-version tags (`@v7`); pinning to commit SHAs is a possible later hardening step.

## 2026-11-11: Prettier with default settings

Empty `.prettierrc.json`, so formatting follows Prettier defaults and matches what `create-next-app` generated.

## 2026-11-11: `check-types` runs `next typegen` first

First CI run failed at `check-types` with `Cannot find name 'LayoutProps'`. Next.js generates that type (and `next-env.d.ts`),
and both are git-ignored, so a fresh checkout does not have them. It passed locally only because earlier builds had created them.
Fix: `"check-types": "next typegen && tsc --noEmit"` in `apps/web`. Lesson: reproduce CI problems from a clean state
(delete generated files, and use `turbo run ... --force` to bypass the cache).

## 2026-11-11: Public GitHub repo under a personal account

GitHub CLI was installed then removed: its login requests broad permissions (including organisation access). Git + GitHub Desktop is used instead.

## 2026-11-13: 3D viewport is a client-only component

WebGL needs the browser, so `Viewport.tsx` is a Client Component (`"use client"`) loaded through `ViewportLoader.tsx` with
`next/dynamic` and `ssr: false`. The bundled Next.js docs say `ssr: false` is not allowed in a Server Component, which is why a
separate client wrapper exists and `page.tsx` stays a Server Component.

## 2026-11-13: Three.js stack versions

`three` 0.187.0, `@react-three/fiber` 9.8.2 (peer range `react >=19 <19.4`, we have 19.3.0) and `@react-three/drei` 10.7.9
(needs React 19, three >=0.159, fiber 9). `@types/three` matches `three`. drei pulls in 54 packages including large ones
(`hls.js`, `@mediapipe/tasks-vision`); only imported parts are bundled, but check bundle size in Phase 9.

## 2026-11-13: Hosting the web app on Vercel (Hobby plan)

Deployed to https://sceneroom.vercel.app from the GitHub repo. Vercel's docs (updated 2026-09-14) list Hobby as free with a monthly
usage allowance and no billing cycle; going over a limit means waiting 30 days for that feature, not a charge. Not verified: the
"personal, non-commercial use" wording (Vercel's fair-use page loaded without its examples) and whether signup asks for a card.
Re-read the Terms of Service before any commercial use.

Setup: import the repo, **Root Directory = `apps/web`**, framework Next.js, other settings default, no environment variables yet.
Vercel's GitHub app is limited to this one repository. These settings live in the Vercel dashboard, not in the repo, so a new Vercel
project would need them entered again. The collab server (Phase 7) and database will not run on Vercel.

## 2026-11-13: Scene data shape (Phase 2)

Schema in `packages/shared/src/scene.ts` (Zod 4.6.7; types are inferred from the schema, so there is one source of truth).

- **Flat map of nodes by id, with `parentId`**, not a nested tree. Updating one node is a simple key write, and a flat map
  maps cleanly onto a Yjs map in Phase 7. The tree for the Hierarchy panel is rebuilt from `parentId`.
- **Rotation in radians** (Euler x, y, z), matching Three.js, so no conversion in the viewport. The Inspector will show degrees.
- **`version` field** (`SCENE_SCHEMA_VERSION`) on every scene, so saved files can be migrated when the shape changes.

## 2026-11-13: Scene logic as pure functions, store as a thin wrapper

`sceneOps.ts` (add, remove with descendants, duplicate subtree, update, set transform) returns new scenes and takes ids as arguments,
so it is easy to unit-test (Vitest 5.1.0) and can later be reused by the collab server and undo/redo. The Zustand 5.1.0 store in
`apps/web` holds the scene and calls these functions. `pnpm test` is a Turborepo task and a CI step.

## 2026-11-13: Pre-push hook runs the four checks (Husky 9.1.7)

Before this, type-check, lint, test and build ran only when someone remembered to; CI (push to `main`, pull requests) and Vercel
ran after the code was already pushed, and a Vercel deploy is not blocked by CI. A git `pre-push` hook now runs
`pnpm check-types && pnpm lint && pnpm test && pnpm build` and blocks the push on failure.

- **Pre-push, not pre-commit:** the build takes seconds to tens of seconds; running it on every small commit would be slow.
- **Husky** keeps the hook in the repo (`.husky/pre-push`), so a fresh clone gets it from `pnpm install` (the `prepare` script sets `core.hooksPath`).
- **PATH handling:** GitHub Desktop does not load `~/.zshrc`, so the hook adds `/opt/homebrew/bin` and runs `fnm env` itself. Tested with a stripped environment (`env -i`): a deliberate type error exits 2, clean code exits 0. Not yet tested from GitHub Desktop itself.
- `pnpm format:check` is not in the hook (the Prettier edit hook already formats); CI still runs it.
- Escape hatch: `git push --no-verify` from a terminal.

## 2026-11-13: Gizmo writes to the store on mouse up, not every frame

drei `TransformControls` changes the three.js object directly during a drag. We read its position, rotation and scale once on `mouseUp`
and call `setTransform`, so one drag is one store change (one undo step in Phase 3) and React does no work per frame. A click on a
handle without moving looks like a click on empty space to R3F (`onPointerMissed` fires when the pointer moved 2 pixels or less, read in
the R3F 9.8.2 source), so `gizmoGuard.ts` ignores "empty click" for 300 ms after the gizmo is used. Snap steps and shortcuts are in `TUNING.md`.
Found by a test: a plain-object lookup for shortcut keys also answered to `"constructor"`, so `modeForKey` uses a `Map`.

## 2026-11-13: Snapping off by default, Shift flips it

The first gizmo version had snapping on, so every drag jumped in fixed steps (0.5 / 15° / 0.1) and fine placement was impossible.
Now the gizmo is smooth by default. `snapEnabled` (toolbar button or X) is the standing choice, and holding Shift inverts it while held
(`snapKeyHeld`), so you can snap briefly while smooth, or place something precisely while snap is on. The blur event clears Shift so it cannot stick.

## 2026-11-13: Camera mouse mapping: left pans, Shift + left rotates

Requested: only the left button moves the camera. `mouseButtons={{ LEFT: MOUSE.PAN }}` on `OrbitControls`. Read in three-stdlib 2.36.1:
with LEFT mapped to PAN, holding Shift, Ctrl or Cmd turns the drag into a rotate, so no custom code is needed. MIDDLE and RIGHT are
left undefined, which the library treats as "no action". Scroll still zooms. Shift is also the temporary-snap key for the gizmo; the
two do not clash because the gizmo pauses orbit controls while its handle is dragged (drei `dragging-changed`), but this needs a browser check.

## 2026-11-13: Shift pressed mid-drag now switches pan/rotate (CameraModifierSwitch)

three-stdlib 2.36.1 `OrbitControls` reads Shift/Ctrl/Cmd only inside `onMouseDown` and keeps that mode until the button is released, and
its state is private. `CameraModifierSwitch.tsx` listens for modifier keys during a camera drag (using the controls' `start` and `end`
events) and sends a synthetic `pointerup` (to the document) plus `pointerdown` (to `controls.domElement`) at the last pointer position
with the new modifier state, so the mode changes without a jump.

- **First attempt failed:** the `pointerdown` was sent to the canvas, but drei's `OrbitControls` listens on `events.connected`, R3F's root
  element (read in drei `OrbitControls.js`: `domElement || events.connected || gl.domElement`). The drag ended and never restarted.
  It now targets `controls.domElement`.
- **Side effect:** R3F listens on that same element, so it also sees the synthetic `pointerdown` and restarts its own "how far did the
  mouse move" measure. The click that ends the drag could then look like a plain click and select or deselect something. `gizmoGuard.ts`
  (`markCameraDragRestarted`, cleared on the next real press by checking `event.isTrusted`) makes `shouldIgnoreClick()` true for that click.
- **Known edge case:** if the cursor is over a gizmo handle when Shift is pressed, the gizmo's own pointerdown listener (same element) may
  start a handle drag. Needs a browser check.

## 2026-11-13: Right-drag rotates the camera

Mapping is now `{ LEFT: MOUSE.PAN, RIGHT: MOUSE.ROTATE }`; the middle button stays unmapped. Shift/Ctrl/Cmd swaps pan and rotate on
either button (three-stdlib 2.36.1 `onMouseDown`). `CameraModifierSwitch` now remembers which button started the drag (from the real
`pointerdown`) and uses it, with the matching `buttons` bit, when it restarts the drag; before, it always assumed the left button.

## 2026-11-13: Object actions (add, duplicate, delete, rename)

All four go through the store and the pure functions in `packages/shared`, so they can become undoable commands in Phase 3.
Adding or duplicating selects the new object; deleting clears the selection. Duplicate copies the whole subtree and offsets only the top
copy (`DUPLICATE_OFFSET`). Names are validated with the same Zod rule as the schema (`normalizeNodeName`: trimmed, 1 to 100 characters);
an invalid name in the text box is undone on blur. Found by reading my own diff: a 100-character name plus " copy" broke the limit, so the
copy's name is cut to the limit (test added). Ctrl/Cmd + D calls `preventDefault` (the browser would bookmark the page). Delete and
Backspace are ignored while typing in a text box. A temporary overlay panel holds rename/duplicate/delete until the Inspector (Phase 3).

## 2026-11-13: Planes are drawn on both sides

A three.js material draws only the front face by default (back-face culling), so a flat `planeGeometry` disappeared when viewed from behind.
Planes now use `DoubleSide`; closed shapes keep `FrontSide` (cheaper, and their inside is never seen). Not changed: a new plane stands upright
(three.js `PlaneGeometry` faces +z); lying it flat like a floor would be a rotation in `createNode`.

## 2026-11-13: Duplicates are numbered, not "copy"

`uniqueCopyName` in `sceneOps.ts`: "Cube" becomes "Cube (1)", then "Cube (2)". Duplicating "Cube (1)" strips the old number first, so you get
"Cube (2)" and not "Cube (1) (1)". It takes the lowest number no object uses yet (delete "Cube (1)" and the next copy reuses it). The base name is
shortened if needed so the result stays within 100 characters. Only the top copy is renamed; its descendants keep their names. This replaces the
" copy" suffix described in the object-actions entry above.

## 2026-11-13: Multi-select (Shift + click, Ctrl/Cmd + drag box, group gizmo)

You chose the Ctrl/Cmd + left-drag trigger because plain left-drag already pans the camera. The selection is a list (`selectedIds`) in the store.

- **Box select:** `BoxSelectController` listens in the capture phase on `window`, so it can turn `OrbitControls` off before the library sees the
  press (otherwise Ctrl/Cmd + left would rotate, which three-stdlib does for any modifier). It projects each object's 3D bounding box to the screen and
  selects those whose screen rectangle touches the box (`rectsOverlap`, tested). Shift at release adds to the selection. A drag under 4 px is a click.
  `CameraModifierSwitch` now only reacts to Shift, since Ctrl/Cmd no longer touches the camera.
- **Group gizmo:** `TransformControls` needs one object, so it is attached to an invisible pivot (a group at the average position). While dragging,
  `pivotNow x pivotAtStart^-1` is multiplied onto each object's starting matrix and decomposed back into position/rotation/scale. One store change on mouse up.
  Known limit: scaling a group of rotated objects can shear them, and rotating a group about its centre is fine but a "local space" mode is not offered.
  This assumes objects are drawn in world space; when the Hierarchy renders parenting (Phase 3) the matrices must be taken relative to the parent.
- **Delete / duplicate** work on all selected objects. `topLevelSelection` drops a selected child whose parent is also selected, so it is not copied twice.
- **No per-object details** for a multi-selection, as requested: the panel shows a count. The Inspector (Phase 3) should do the same.
- Found by lint: values from `useMemo` may not be mutated (React Compiler rule), so per-drag data lives in a `useRef`.
- Needs a browser check: the group gizmo, the box, and Ctrl+click on a Mac (Ctrl+click is a right-click there; Cmd is the intended key).

## 2026-11-13: Hierarchy panel first, re-parenting later; plain Tailwind instead of shadcn/ui for now

Phase 3 starts with the Hierarchy list (tree, select, Shift/Ctrl/Cmd + click to multi-select, Hide/Show). The panels are small, so they use plain Tailwind
like the rest of the overlays. shadcn/ui (the plan's choice) is deferred until a component really needs it (dialogs, colour picker for the Inspector);
its setup for Tailwind 4 would be checked in the docs first.

- **Why re-parenting is a separate step:** drawing children inside their parent changes the maths in `MultiSelectionGizmo` and the single gizmo
  (they assume world space), so it gets its own branch, with tests for cycle prevention and keeping the world position.
- **Tree logic is pure** (`buildSceneTree`, `flattenTree`); a node with a missing parent is shown at the top level so nothing disappears.
- **Bug found by reading the library code:** neither R3F nor the three.js raycaster skips `visible={false}` objects, so a hidden object would still
  catch clicks and block the ones behind it. Hidden meshes now use a "hit nothing" `raycast`. Box select already ignored hidden nodes.
- The Add buttons moved from their own bar into the Hierarchy panel. The left panel is 16rem wide and can overlap the centred mode toolbar on narrow windows.

## 2026-11-13: New editor look: docked panels, Add menu, tool dock

The first overlay UI looked rough, so the look was designed on a canvas first and then built. Changes: panels are docked beside the 3D view (nothing covers it);
one Add button opens a menu with a picture and a line per shape (keys 1 to 5 add a shape); the mode bar became a bottom-centre dock with icons and key hints;
a small card lists the mouse controls; the tree has shape icons, eye buttons and amber selection (the same amber as the outline in 3D); a search box filters by name
(`searchNodes`, tested; `/` focuses it); the right panel shows the name and actions for one object, a count and removable name chips for several, and a hint for none.

- **Colours as theme variables** (`--color-ed-*` in `globals.css`): one colour, one meaning (amber = selected, indigo = you can act, red/green/blue = axes).
- **Left out on purpose** (they would be fake today): undo/redo buttons, Share, collaborator avatars, project name editing, Perspective chip, Roughness/Metalness sliders.
  The top bar shows the logo and a plain "Untitled scene".
- **Fonts:** kept Geist (already loaded by Next.js, close to the design's Inter); no new font download. The body no longer forces Arial.
- **Not yet built from the design:** the Inspector's Transform and Colour fields, drag-to-re-parent. Those are the next steps.
- **Dev server note:** running `pnpm build` while `pnpm dev` is running shares the `.next` folder and left the dev server serving a stale stylesheet. Restart `pnpm dev` after a build if the page looks unstyled.

## 2026-11-13: Inspector fields

Position, Rotation and Scale fields plus colour, for one selected object (a multi-selection shows no fields, as requested).

- **Validation is pure and tested:** `parseNumberInput` accepts "1.5", "-2", ".5", "1,5" (comma) and a trailing degree sign, and rejects "1.5.2", "1e5", "abc" and anything beyond +/-100000.
  `editTransform` refuses a scale of 0 (it would flatten the object and break the gizmo) but allows a negative scale (mirroring). Hex colours go through `normalizeHexColor` (3 or 6 digits, with or without `#`).
- **Behaviour:** the box shows the scene's value until you type; Enter or clicking away saves, Escape cancels, text that is not a number turns the box red and is dropped. Up and Down arrows nudge; Shift is 10 times more.
  A scale of 0 is dropped silently on leaving the box (the live red state only checks "is it a number"); worth a visible message later.
- **Rotation** is stored in radians (matches three.js) and shown and typed in degrees.
- **Left out:** dragging the axis letter to scrub a value, the "keep proportions" link button, roughness and metalness (not in the scene data yet; Phase 4).
- **Dev server:** this time the dev server was stopped by name (`pkill -f next-server`) after `pnpm build`, not by port, because `lsof` also lists browser processes connected to the port.

## 2026-11-13: Undo / redo as snapshots with labels

History is two stacks of earlier states (`packages/shared/src/history.ts`, pure and tested). One step restores `{ scene, selectedIds }`.
Snapshots are cheap here: scenes are immutable and share every node that did not change, so 100 steps cost little memory.

- **Why snapshots, not command objects:** every change already goes through the store with a pure function, so the old scene IS the undo. Commands would need an inverse for each action (more code, more bugs).
  The cost: steps cannot be merged or replayed on another machine. Real-time collaboration (Phase 7) needs per-user undo on top of a shared Yjs document; this history will be replaced there, but its interface (labels, undo/redo, one step per user action) is what the UI uses.
- **One step per user action:** a gizmo drag is recorded once, on mouse up (group drags too). Each Inspector commit, Add, Delete, Duplicate, Rename, Hide/Show and colour change is one step.
- **Not undoable:** selection, gizmo mode, snapping, panel state (as in most editors). Undo restores the selection that existed before the change.
- **No empty steps:** a change that changes nothing (gizmo released without moving, same colour, same name) records nothing; checked with `transformsEqual` and plain comparisons, tested in the store.
- **Labels** ("Undo add cube") show in the button tooltip. Limit 100 steps.
- **Vitest added to `apps/web`** (5.1.0) so the store, which holds the history, has real tests (11).
- Known limit: pressing Undo while a gizmo drag is still in progress is not guarded; the drag's end would then record from the older state. Rare; revisit if it shows up.

## 2026-11-13: Resizable panels and dragging values (Unity-style)

- **Panel widths** are UI state in their own store (`layoutStore.ts`), not in the scene, so they are not part of undo and not shared with other people later. Limits and the "keep the 3D view at least 360px" rule are pure functions in `packages/shared` (tested).
  Widths are remembered in `localStorage` under `sceneroom.layout.v1`; what is read back is validated with Zod and clamped (the window may be smaller than last time). The saved values are read after the first render (an effect), not during it,
  so the server render and the first browser render match; the cost is a possible one-frame jump from the default width to the saved one. Storage errors are logged, not hidden.
- **The FPS counter** is placed by the page, outside the panels, so `EditorShell` publishes the left panel width as a CSS variable (`--left-panel-width`) and the counter's class uses `calc(var(...) + 12px)`.
- **Dragging an axis letter** changes the value live. Many small changes would flood the undo history, so the store has `beginEdit` / `previewNodeTransform` / `endEdit`: previews change the scene without recording, and `endEdit(true)` records ONE step
  from the state at `beginEdit` (`endEdit(false)` restores it). Undo and redo are ignored while an edit is in progress, which also closes the gap noted for gizmo drags... for the Inspector only (a gizmo drag is still not guarded).
- Value changes are accumulated per mouse movement, so pressing Shift or Alt in the middle of a drag changes the speed from then on without making the value jump. The result is rounded to the field's decimals. Scale never passes through 0 (the preview is skipped).
- The cursor over an axis letter is the standard left-right resize cursor (`ew-resize`), kept during the drag by setting it on the page body.

## 2026-11-13: Re-parenting (drag in the scene list, Parent list in the Inspector)

- **Rendering nested.** Each object is drawn as a three.js mesh INSIDE its parent's mesh, so transforms combine by themselves (a parent's scale also scales its children, as in Unity). The scene data stays a flat map with `parentId`; the tree is rebuilt for drawing.
  Moving under a new parent remounts the mesh in the React tree; refs and the mesh registry update on their own.
- **Keep the place in the 3D view.** `localTransformUnder` takes the object's world matrix, multiplies by the inverse of the new parent's world matrix and decomposes it (tested: the world position is the same before and after).
  Known limit: under a parent with uneven scale, an object turned at an angle cannot always be written as plain position / rotation / scale (it would need a shear); the nearest transform is stored.
  The maths uses the real three.js objects, so it is in the web app, not in `packages/shared`; the rules (can this move happen, loops, one undo step) are pure and tested in `shared` and in the store tests.
- **Rules.** `canReparent` refuses an object under itself or under anything inside it. Several selected objects move together, but only the top ones (children follow). If any one cannot go to the target, none move. Dropping on the same parent changes nothing and records nothing.
- **Dragging rows** uses pointer events (like the other drags), not the browser's built-in drag and drop, which does not work reliably on buttons in Firefox. A press that moves under 5px stays a click; Escape cancels; the click that follows a drag is ignored.
  There is no reordering of siblings: the order is the order they were created in (changing it would need an order field in the scene data).
- **The Parent list in the Inspector** is the keyboard and screen-reader way to do the same thing. Choices that would make a loop are greyed out.
- **Group gizmo with parents.** It moves only the top objects of the selection and works out each new local transform relative to that object's own parent; the pivot is placed from world positions after each change.
  Box select now measures only an object's own shape (not the objects inside it), and ignores objects hidden through a hidden parent (`isEffectivelyVisible`).
- **Hidden parents.** Hiding an object hides everything inside it; hidden objects, and those inside them, no longer catch clicks.
- **Not done:** per-parent "folded" memory survives undo only as UI state (it is not part of the scene); dropping onto a collapsed parent unfolds it.

## 2026-11-13: Add menu fits the panel width

Found from a screenshot: with the Scene panel dragged narrow, the 256px Add menu (aligned to the Add button) stuck out past the left edge of the screen and its text was cut off.
The menu is now placed against the whole Scene panel (`left-3 right-3`, at most 18rem wide) instead of against the button, so it fits any panel width; item hints are cut with an ellipsis. The small round "N" in the bottom-left corner of dev builds is Next.js's own dev indicator, not part of the app; it does not appear in the production site.

## 2026-11-13: Locking objects

A locked object cannot be edited. What "edited" means is decided in one place, the store, so no panel, shortcut or drag can get around it (the interface also greys things out, but that is only for the user).

- **Blocked:** move / rotate / scale (gizmo, group gizmo, Inspector fields, dragging a value), rename, recolour, delete, moving it under another object, and putting anything inside it.
- **Still allowed:** selecting it from the scene list (so it can be looked at and unlocked), hide / show (a display choice, not an edit), duplicate (the copy is a new object, and is locked too because it copies the flag), and lock / unlock itself.
- **Inherited:** like hiding, locking a parent locks everything inside it (`isEffectivelyLocked` walks up the parents). A child locked this way shows a padlock that cannot be clicked; unlock the parent.
- **In the 3D view:** locked objects get no gizmo and do not catch clicks or the selection box, so you cannot grab them by accident and can pick what is behind them. They can still be selected from the list.
- **Mixed selections:** delete and the group gizmo skip the locked objects and act on the rest; locked ones stay selected. With only locked objects selected the Delete button is off and no gizmo appears.
- **Data:** `locked: z.boolean().default(false)` on each node. The default means scenes without the flag load as unlocked, so the schema version stays 1 (nothing is saved to files yet).
- **Undo:** lock and unlock are undo steps ("Lock", "Unlock"); several objects at once is one step.
- **Not done:** a lock does not stop other people in Phase 7 (collaboration); there it should be enforced on the server too.

## 2026-11-13: Move-gizmo arrow direction fixed; Add menu sits under the Add button

- **Arrow pointing at the object.** drei's `TransformControls` (three-stdlib 2.36.1) flips an axis to face the camera. When the camera is on the far side of an axis, it hides the normal arrowhead ("fwd") and shows a second one ("bwd"),
  mirrored to the other side. That second arrowhead is built pointing toward the object, so after the mirror it sits on the outside and points back at the object (seen as the red X arrow; Y and Z have the same bug).
  Checked by building the real controls in a script: before the fix `bwd` is inward for X, Y and Z; after giving each `bwd` arrow the shape of its `fwd` arrow it is outward.
  `Gizmo.tsx` wraps `TransformControls` and does this once after it mounts. It reads the library's private `gizmo.gizmo.translate` group (and does nothing if it is missing), so re-check it when three-stdlib or drei is updated. Both the single and the group gizmo use it.
- **Add menu placement (corrects the entry above).** Anchoring the menu to the whole panel (`left-3 right-3`) fixed the narrow case but made it open on the left of a wide panel, away from the Add button.
  Now its right edge is under the Add button (`right-3.5`, the header padding) and it is 18rem wide but never wider than the panel (`max-w-[calc(100%-1.75rem)]`), so it follows the button in a wide panel and shrinks to fit in a narrow one.

## 2026-11-13: Proposed: advanced editing roadmap (deformers first)

A plan only, in `docs/editor/ADVANCED-EDITING.md`; nothing is built or verified yet. The key proposals:

- **Deformers (modifiers) come first** (Bend, Twist, Taper, Noise, Mirror, Array, Subdivide): they are non-destructive and the data is a few numbers, so they fit our undo and later collaboration with no new mesh storage.
  They also give the "bending" asked for, and "Apply" is the bridge to real mesh data.
- **Edit mode and sculpting need a foundation first:** a real editable-mesh object, big meshes stored as separate binary assets (the scene holds only an id), undo by difference (not whole snapshots), modes (Object / Edit / Sculpt), updates that bypass React,
  and a first collaboration rule of "one editor per mesh". Choosing the mesh format is a Phase 5 task, because saving and export must carry custom meshes.
- **Order:** Phase 11 Deformers (can move right after Phase 5), 12 environment tools, 13 edit mode, 14 sculpting, 15 characters. Phase 10 stays "polish and extras".
- **Not decided:** which libraries to use (BVH, boolean, half-edge, skinning). Each needs the usual research (official docs, real latest version, licence) before choosing.

## 2026-11-13: Proposed: importing outside models and assets

A plan only, in `docs/editor/ASSETS-AND-IMPORT.md`; nothing is built or verified yet.

- **GLB first.** One file holds shapes, materials, textures and animation, and most free model sites offer it. glTF with separate files, then OBJ, later; FBX probably never (closed format).
- **A "model" object kind** that stores only an asset id plus the normal object data, so the gizmo, Inspector, undo, lock and parenting all work on it unchanged. Its inner parts stay inside the file at first (one object); showing and editing them comes with the mesh tools.
- **One asset system** for imported files and for big editable meshes: the scene holds an id, the bytes live in separate storage (IndexedDB first, object storage later), content-addressed (id = hash of the contents, so a duplicate is stored once).
  A missing asset shows a placeholder with a message instead of failing.
- **Outside files are untrusted:** size and triangle limits, check the file's first bytes (not only the extension), never fetch addresses inside a `.gltf`, explain every failure, validate our own asset records with Zod.
- **Licences:** each asset records its source and licence. Because the repository is public, no third-party model is added to it without checking its licence.
- **Order:** import and the Assets panel (steps 1 and 2) need no database or accounts, so they can be built right after materials, ahead of the rest of Phase 5.

## 2026-11-13: Materials start with roughness and metalness

- **Two numbers per object**, 0 to 1, in the scene data (`roughness`, `metalness`) next to `color`. They map straight onto three.js's standard material, which is also what glTF uses, so import and export (Phase 5) will line up.
  Texture maps, emissive colour and transparency are later steps.
- **Defaults 0.6 and 0.1** (from the design), not three.js's own 1 and 0, so new objects look slightly satin instead of fully matte. Objects made before this change load with the same defaults, so they look a little different than before.
  Old scenes need no migration (`.default(...)` fills the values in), so the schema version stays 1.
- **Dragging a slider is one undo step**, using the begin / preview / end mechanism from value dragging; arrow keys and typed numbers are one step each. The preview is ignored for locked objects and when no edit is in progress.
- **Known limit:** metal needs an environment to reflect. With only the two lights we have now, high metalness looks dark. A reflection environment (generated in code, no download) belongs to the environment step.
- **Reset buttons** next to each slider put the value back to the default in one undo step; they are greyed out when the value is already the default, and for locked objects.
- **Not built:** a colour picker for non-hex input, per-material presets (plastic, gold, glass), and materials shared between objects.

## 2026-11-13: Convention: every changeable value has a reset button

Asked for as a standing rule. Any control that changes a value gets a reset button that restores its default: one undo step, greyed out when already at the default or when the object is locked, with a tooltip naming the value it resets to.
Done so far: Colour, Roughness and Metalness each have their own, and so does each row of the Transform (Position, Rotation, Scale), which resets only that row. The old "reset all three" button in the Transform header was removed on request, once the per-row ones existed (one reset per thing; do not keep a second button that does the same job).
The default always comes from one named constant (`IDENTITY_TRANSFORM`, `DEFAULT_COLOR`, `DEFAULT_ROUGHNESS`, `DEFAULT_METALNESS`) so the button and the "new object" code cannot disagree; `DEFAULT_COLOR` moved to `scene.ts` for that reason. `resetTransformGroup` (pure, tested) resets one part of a transform and leaves the rest.
Left without one: the name (no starting value), the Parent list (a choice), and the panel widths (double-click the edge). Future controls (light intensity, fog, modifier amounts, brush size) follow the same rule.

## 2026-11-13: Colour picker uses the browser's own chooser

The Appearance swatch became a native `<input type="color">`: free choice of any colour with no new library, accessible by default, and it works with the hex box, the quick colours and the reset button.

- **One undo step per pick.** The picker sends a stream of `input` events while you drag inside it. The first one starts an edit (`beginEdit`), each one previews (`previewNodeColor`, which ignores bad colours, locked objects and calls with no edit in progress), and the browser's `change` or `blur` ends it (`endEdit(true)`). If the panel goes away in the middle (another object is selected) the cleanup ends the edit, so Undo is never left blocked.
- **Trade-off:** the chooser looks different in each browser and operating system, and on some it only reports the final colour when closed. A custom picker (saturation square, hue bar, alpha) would look the same everywhere and could sit inside the panel; it is a possible later upgrade.
- **Not verified:** how each browser fires `change` and `blur` around the picker. Needs a check in Chrome, Safari and Firefox; the worst case is two undo steps for one pick, not lost changes.

## 2026-11-13: Proposed: "Surface and shading" step, and a `material` section in the scene data

Agreed in principle (the name was chosen by the owner's request; "Appearance 2" was rejected as unclear). A plan only; nothing is built.

- **What:** Emissive, Opacity (solid / see-through / cut-out), Double-sided, Smooth or flat shading with an angle limit, Cast and Receive shadow switches, Reflection strength. Built after model import and before lights. Each control gets a reset button, a named default and a row in `TUNING.md`.
- **Move `roughness` and `metalness` into a `material` object** on each node, in the same step. With a dozen or more surface values, flat fields on the node get crowded, and later features need a place for them: shared materials (an id instead of inline values) and material slots (a list of materials per mesh).
  Old scenes need no migration (Zod `.default(...)` fills the new section in), so the schema version can stay at 1, but this must be tested with an old-format scene.
- **Order of the bigger ideas:** texture maps, presets and shared materials after the asset system (Phase 5); advanced surfaces and material slots after that; viewing aids (matcap, wireframe, normals, X-ray, UV checker) with Edit mode and Sculpting. Details in `ADVANCED-EDITING.md`, section F.
- **Not verified:** that three.js's installed material class supports every advanced surface listed, and how each maps to glTF export; checked before building.

## 2026-11-13: Model import, step 1 (import a GLB)

Built as planned in `ASSETS-AND-IMPORT.md`, with these choices. Not yet tried in a browser; the loader and the limits are covered by tests that use a GLB built by hand (one triangle, so no licence question).

- **Loader:** three.js's own `GLTFLoader` (version 0.187.0, in `three/examples/jsm`), `parseAsync(bytes)` from memory, no extra package. drei's `useGLTF` was NOT used: by default it downloads Draco decoders from a Google address, and it takes web addresses, not bytes in memory.
- **No network from a model.** A `.glb` can still point at outside files (by web address). The loader's loading manager is given a URL filter that only lets `data:` and `blob:` addresses through; anything else is counted and the import is refused with "needs N files from outside itself". Tested.
- **Not supported yet, with a plain message:** Draco, Meshopt and KTX2 compression (the loader's own errors are recognised), `.gltf` with separate files, OBJ and FBX.
- **Checks before parsing:** extension `.glb`, not empty, under 50 MB, then the first 12 bytes (`glTF`, version 2, a length that fits) so a renamed text file is refused. After parsing: at least one shape, under 500,000 triangles. A refused file is not stored.
- **Scene data:** new object kind `"model"` with `assetId`; `scene.assets` holds `{ id, name, type, bytes, triangles, boundsMin, boundsMax }` per file (Zod-checked; both new fields have defaults, so older scenes load; schema version stays 1).
  An object with kind `"model"` but no asset record shows a red placeholder instead of failing.
- **Where files live:** an `AssetStorage` interface with an in-memory version for now. Files are lost on reload, as the scene is (no saving yet). IndexedDB comes with saving (Phase 5).
- **Same file twice:** the id is the SHA-256 of the bytes, so the file and its loaded scene are stored once; each object gets its own clone (`SkeletonUtils.clone`).
- **Placing:** a new model is scaled so its longest side is 4 units and stands with the middle of its bottom face at the origin (`fitScale`, `modelOffset`, tested), selected, as one undo step ("Import <name>").
- **In the 3D view:** a model is a group, so (a) selection shows an amber box around it (a shape's outline trick needs one mesh), (b) hidden and locked models get no click handler (an object without one is not tested for clicks), (c) box select uses the box around everything in the group, (d) the gizmo, group gizmo, lock, hide, duplicate, delete, parenting and undo work as for any object.
  The Inspector shows the file's details instead of Colour and Roughness / Metalness (a model has its own materials).
- **Dropping files:** drop on the 3D view imports the first file (others are mentioned and skipped). Anywhere else on the page a dropped file is cancelled, because the browser would otherwise open it and replace the editor (and the scene is not saved).
- **Not done / risks:** the Assets panel; model animation (shown still); very large models are parsed on the main thread and can freeze the page for a moment (a Web Worker is a later option); memory use is not measured; behaviour in Safari and Firefox is unchecked.

## 2026-11-13: Linked scale switch

Asked for as "a link in Transform": linked, changing one of X, Y, Z changes all three; unlinked, only that one.

- **Scale only.** Linking Position or Rotation has no useful meaning (it would move an object along a diagonal, or spin it on all axes at once), so the switch is on the Scale row only. Say if other rows should have it.
- **Proportional, not equal.** Linked means "change the other two by the same factor" (`editScaleProportionally`): a box 1 x 2 x 4 with X typed as 2 becomes 2 x 4 x 8, keeping its shape. Setting all three to the same number would flatten a stretched object. Negative (mirrored) scales keep their mirroring; a scale of 0 is still refused; a result above the 100,000 limit is refused as a whole.
- **Default on** (a start value in `layoutStore.ts`): scaling an imported car or a cube usually means "bigger or smaller", not "stretch it". It is a screen setting, kept while you select other objects but not saved with the scene or across reloads. Making it a per-object setting would need a field in the scene data (and undo steps for toggling it), which seemed too heavy for a convenience.
- **Where it applies:** typing, arrow keys and dragging an axis letter all go through the same function, and a drag stays ONE undo step. The gizmo's Scale handles, the Reset button and the group gizmo are unchanged.
- **Reset-button rule:** the switch is a toggle, not a value with a default, so it has no reset.
- **Layout:** the Scale row's label now holds three small buttons (reset, link), so the label column grew from 68 to 76px and the Inspector's smallest width from 260 to 280px (`RIGHT_PANEL_LIMITS`).

## 2026-11-13: Autosave in the browser (IndexedDB)

Prompted by the scene and imported models vanishing on every page reload (the scene lived only in memory). Not yet tried in a browser; the storage and the autosave logic are covered by tests (`fake-indexeddb`, fake timers).

- **IndexedDB, no library.** It holds big binary files (localStorage cannot) and is built in. A small wrapper turns its requests into promises and waits for the transaction to complete (data really written), not just for the request to be accepted. Version 1: two stores, `scenes` (key `current`) and `assets` (key = file fingerprint).
  `fake-indexeddb` 6.2.8 (Apache-2.0, Node 18 or newer) is a dev-only test helper.
- **Order matters.** Saving starts only after the saved scene has been restored. Otherwise the starting scene (one cube) could overwrite the real one in the first moments. If the saved scene cannot be READ (an error, not bad data), saving stays off, so a temporary problem cannot destroy the saved copy; reloading tries again.
- **Saved data is outside data.** It is parsed with the scene's Zod schema when read, so scenes saved by an older version load with the new fields' defaults, and damaged or hand-edited data is refused. Refused data is copied to `unreadable-backup` before anything can overwrite it, and the user is told.
- **When it saves:** 500 ms after the last change to the scene (not for selecting things or changing the gizmo mode), again right away if a change arrives during a write, immediately when the tab is hidden or the page is left. A failed write (full or blocked storage) is shown in the top bar and as a message, is remembered as "unsaved", and is retried on the next change. If something is still unsaved when the page is closed, the browser asks to confirm.
- **Imported files** are written to storage at import time, before the object appears; if that fails the import is refused with a clear message (usually "the browser storage is full"). If IndexedDB is not allowed at all (some private windows), files and the scene stay in memory and a message says they will be lost.
- **What is NOT saved:** the undo history (a reload starts fresh), the selection, panel state. Panel widths were already saved separately.
- **Limits and open questions:** one scene only (named projects come with the backend); two SceneRoom tabs would overwrite each other (last write wins); stored files that no object uses are never deleted; the browser may delete site data under storage pressure unless the site asks for "persistent storage" (not requested yet); the starting cube appears for a moment before a saved scene replaces it; behaviour in Safari and Firefox is unchecked.
- **Correction to an earlier note:** I said running `pnpm build` while `pnpm dev` is running could leave the dev server serving stale files. Next.js 16 keeps dev output in `.next/dev` and build output in `.next`, so they should not clash, and that explanation is doubtful. What did reset the scene was restarting the dev server (a reload). Builds are run without touching the dev server from now on.

## 2026-11-13: Copy, cut, paste and the right-click menu; range selection in the list

- **Clipboard is inside the app, not the system clipboard.** Objects can contain imported models, whose files cannot travel as text, and the scene data is private to the app. So Ctrl/Cmd + C does not put anything on the computer's clipboard and cannot paste into another app or tab. A real clipboard (JSON for plain shapes) is a possible later step. The clipboard is cleared by a reload.
- **Snapshot semantics.** Copy takes the objects and everything inside them (and the records of the imported files they use) at that moment. Editing or deleting the originals afterwards does not change what will be pasted. It is not part of undo (copying changes nothing in the scene).
- **Paste rules:** every paste makes NEW objects; a top object goes back into its old parent if that still exists and is not locked, otherwise the top level; a name already in use is numbered ("Cube (1)"), a free name is kept (so cut-and-paste restores the name). A copy lands one `DUPLICATE_OFFSET` beside the original and each further paste one step further, so copies do not stack; a cut comes back exactly where it was, then moves along.
- **Cut and locks.** Cut = copy + delete, as one undo step ("Cut"). Locked objects cannot be deleted, so they are not cut and not copied by Cut; Copy and Paste of a locked object work and the copy is locked too (same as Duplicate).
- **Shortcuts do not fight the browser.** Ctrl/Cmd + C and X only act when something is selected and no text is selected on the page; Ctrl/Cmd + V only when there is something to paste; typing in a box is never touched (as for the other shortcuts).
- **Right-click menu.** One menu for the 3D view and the scene list. It acts on the selection: right-clicking an object outside the selection selects it first, inside keeps the selection. Right-clicking empty space shows only Paste (and only if there is something to paste). The right button also rotates the camera, so in the 3D view the menu opens when the button is released without having moved more than 4 pixels; the browser's own context-menu event is only cancelled (on a Mac it arrives at press time and cannot tell a click from a drag). Hidden and locked objects are skipped when picking, like for left clicks.
  Items: Cut, Copy, Paste, Duplicate, Rename (focuses the name box), Hide / Show, Lock / Unlock, Reset transform, Delete. Items that cannot apply (for example Delete when everything is locked) are greyed out. Opening with the keyboard (the context-menu key) is not handled yet. The menu closes on Escape, a click elsewhere, a scene or selection change, or a window change.
- **Range selection in the scene list**, like a file browser: Shift + click selects every row between the anchor and the clicked row as the list is shown now (folded children and rows filtered out by search are not in it); Ctrl/Cmd + click adds or removes one row; Ctrl/Cmd + Shift + click adds the range. The anchor is the last row clicked or Ctrl/Cmd-clicked, or the only selected object however it was selected. This changes the old behaviour where Shift, Ctrl and Cmd all toggled one row. Shift + click on an object in the 3D view still toggles it.
- **Not done:** keyboard range selection in the list (Shift + arrows), Ctrl/Cmd + click to toggle in the 3D view, pasting into several selected objects at once.

## 2026-11-13: Cut marks, paste moves; where a paste goes (replaces the cut rules above)

Feedback after testing: cut deleted the object at once, and it was unclear how to paste a cut child somewhere else (for example as a top-level object). Now:

- **Cut only marks.** The cut objects (and everything inside them) are shown greyed: faded in the list, drawn at 40 percent opacity in the 3D view (a grey wireframe box for imported models, whose materials are shared between copies and so cannot be faded). Nothing is deleted, moved or recorded for undo. Locked objects cannot be cut. Copying or cutting something else replaces the mark; Escape cancels it.
- **Pasting a cut MOVES the same objects** (they keep their ids, so selection and anything pointing at them stay valid), as one undo step "Paste", keeping their place in the 3D view (the same world-position maths as dragging in the list). The clipboard is then emptied: the objects are no longer where they were cut from. This replaces the earlier rule that cut = copy + delete.
- **Where a paste goes** (`pasteTarget`, pure and tested):
  - plain Paste (Ctrl/Cmd + V, "auto", `resolveAutoPlacement`; changed 2026-11-14 after the owner asked for "cut A, click B, paste = A becomes B's child"): INSIDE the single selected object, unless that object is part of what was copied or cut (then beside it, so a copy never goes inside itself). Nothing selected: the top level. Several selected: beside them. Applies to copy and cut alike.
  - Ctrl/Cmd + Shift + V or the menu's "Paste beside": BESIDE the selected object, in its parent (several selected sharing a parent: that parent; otherwise the top level). The menu's plain Paste reads "Paste into <name>" when it will go inside.
  - the menu's "Paste at top level" (and Paste on empty space): the top level.
  - Refused with a message in the bar over the 3D view: a locked parent (or one inside a locked object), and, for a cut, an object that is one of the cut objects or inside one (an object cannot go into itself).
- **Copies keep their place when the parent changes.** A copy pasted into a different parent than the original's gets a transform worked out from the original's real 3D object (`localTransformUnder`), so it appears where the original is (plus one step), not at the parent's origin. Pasting beside the original keeps its local transform (plus one step).
- **Not done:** greying every cut object's materials for models, pasting into several selected objects at once, a visible "paste" cursor or preview, cut and paste across tabs.

## 2026-11-13: Taking an object out of its parent by dragging; space between rows

Feedback: dragging a child in the scene list could not make it a top-level object again, and the rows had no space between them.

- **Top-level drop targets.** There was only a small zone at the very end of the list, and dropping in other empty space did nothing. Now (a) while dragging something that has a parent, a dashed bar stays at the TOP of the list ("Drop here to make it a top-level object"), always in view even in a long, scrolled list, and (b) ALL the empty space under the rows is a drop target (a dashed area while dragging). Both mean "top level". The Parent list in the Inspector ("None") and cut-then-paste at the top level do the same without dragging.
- **A selected child of a selected parent now drags on its own.** A move acts on the top objects of a selection, so dragging such a child used to move nothing (it was assumed to follow its parent). If the dragged row is not one of the selection's top objects, only that row moves.
- **Spacing:** the list is a flex column with `gap-1` (4px) between rows; the bottom drop area takes the remaining height.
- **Still not possible:** putting a dragged object at a chosen position among its siblings. The order of siblings is the order they were created in (it would need an order field in the scene data), so "drop between two rows" would not do what it looks like. Dropping on a row means "make it a child of that row".

## 2026-11-14: Order of siblings, and dropping between rows

Asked for: put a child right under its parent, and rearrange the hierarchy.

- **`order` in the scene data.** Before, siblings were shown in the order they were created (the order of the keys of the node map), which cannot be changed and would not survive the shared Yjs document (Phase 7). Each node now has `order: number` (Zod `.default(0)`): smaller first, and equal numbers keep creation order, so scenes saved before this load unchanged (every order is 0). The schema version stays 1.
- **Whole-list renumbering on a move.** Placing an object renumbers its new siblings 0, 1, 2... (`placeAmongSiblings`) instead of using fractions between neighbours. Lists are short and it avoids number drift. The cost is that a move touches every sibling in that parent (fine for undo snapshots); for real-time collaboration (Phase 7) fractional ordering would conflict less, and can replace this later without changing the interface.
- **A move that changes nothing returns the same scene** and each node keeps its object identity, so "drop before yourself" or "already last" records no undo step. The store decides this by comparing objects, not by looking at the move.
- **Where new objects go:** `addNode` always puts the object at the end of its parent (the order it carries is ignored), which covers adding, importing, pasting and moving into a parent. Duplicates keep the original's number, so they appear right after it (equal numbers: creation order). Subtrees are read in display order, so copies keep the order of what is inside them.
- **Drop zones in the scene list.** The top quarter of a row = just before it, the bottom quarter = just after it, the middle = inside it (last child). The bottom of an OPEN parent that has children = its first child, which is the place right under it (that is where the list shows the next row). Closed parent or a row without children: after it, in its parent. A blue line, indented to the level the object would get, shows the place; the middle shows the outline and "Make a child" as before. The top bar and the empty space still mean "top level, last".
- **No dead strip between rows.** The space between rows is padding on each row's `<li>` (4px in total) and not a gap in the list, so the pointer is always over some row while dragging through the list.
- **Dragging several selected rows** puts them in front of the same place in the order they are listed. Dropping a row next to itself is not offered.
- **Moves between parents keep the world position** as before; a reorder inside the same parent keeps the transform exactly as it is (no recomputing, so no rounding noise).
- **Also:** Move up and Move down in the right-click menu (one place among the siblings, single object, not locked). Keyboard reordering (Alt + arrows) is not done.

## Assets panel (2026-11-14)

- **A tab in the left panel** next to Scene (each tab shows a count; the Add button only shows on the Scene tab; Import is on both). It first was a folded section under the scene list, which the owner did not like, so it became a tab. With no imports the tab says how to import. Each file shows its name, triangles, size and how many objects use it. Buttons: place another copy, source and licence note, delete.
- **Rename** changes the file's name in the panel only; objects keep their own names. **Note** (up to 500 characters) lives on the asset record in the scene, so it is saved with the scene. Old scenes load with an empty note.
- **Deleting a file also deletes every object that shows it** (and their children) as ONE undo step, after a confirmation when objects use it. An object without its file would only be a placeholder. Undo brings all of it back.
- **Known gap:** the file's bytes stay in the browser's IndexedDB after delete (so Undo can restore it). Cleaning up files no scene uses is not done yet.
- **Thumbnails** are drawn in the browser with one shared small three.js renderer (128 px, transparent background, one asset at a time in a queue), from a copy of the loaded model, framed by `thumbnailFraming` (pure, tested). They are kept in memory for the visit, not saved: they are cheap to draw again and would only make the scene bigger. While one is being drawn, or if it fails, a model icon shows.
- **Dragging an asset into the 3D view** uses the browser's own drag and drop (the whole asset card is the handle, except while pressing in a text box, so typing and selecting text still work; the label is `application/x-sceneroom-asset`, value = asset id). `AssetDropController` (inside the Canvas, because it needs the camera) turns the drop point into a ray and `groundHit` (pure, tested) finds where it meets the floor at height 0; the object stands there. A drop above the horizon puts it at the middle. While the pointer is over the 3D view a see-through copy (40% opaque, its own copies of the materials so the real objects are not faded; `AssetPreview.tsx`, `PREVIEW_OPACITY`) follows it, and on drop the solid object takes its place. One undo step "Place <name>".
- **Not done:** search and folders in the Assets tab; drop onto a specific object to make it a parent.

## Surface and shading (2026-11-14)

Built from the plan "Surface and shading" (2026-11-13), with these choices.

- **`material` section.** `roughness` and `metalness` moved off the node into `node.material`, with the new values: `emissiveColor`, `emissiveIntensity`, `opacity`, `doubleSided`, `flatShading`, `castShadow`, `receiveShadow`. Colour stays on the node. Every field has a Zod default, so the schema version stays 1. `sceneNodeSchema` first runs `migrateLegacyMaterial`: an older saved object with flat `roughness` / `metalness` gets them moved into `material` (and an older plane becomes double-sided, because it was always drawn from both sides). Tested with the old shape, with a missing section, with a half-filled section, and with out-of-range values (still refused, also in the old flat shape).
- **The migration also covers the browser's autosave**, so a scene saved before this change opens normally.
- **Opacity is one slider.** The plan had "solid / see-through / cut-out". Cut-out needs a texture with transparent parts, which we do not have until texture maps, so it waits for them. 1 = solid, below 1 = see-through (`transparent`, no `depthWrite`). A cut object is still drawn at 40% (or less if the object is already more see-through).
- **Flat shading, without the angle limit.** A switch (`flatShading`). The angle limit (smooth edges below an angle, hard above) needs normals recalculated on the geometry; left for later.
- **Reflection strength postponed** until the environment step: with no environment map it would change nothing you can see.
- **Shadows.** The canvas has shadows on; the one directional light casts them (2048 map, a 15-unit area around the middle); an invisible 200-unit ground (`shadowMaterial`, no clicks) catches them. Default is cast ON and receive ON, so existing scenes now show shadows. Models take the two switches too (applied to every part of the model); their own materials are left alone, so a model shows only the two shadow switches in the Inspector.
- **Changing a shader setting rebuilds the material** (`key` on flat shading, double-sided and solid / see-through), because three.js builds its shader for those. Bug found in testing: without solid / see-through in the key, lowering opacity did nothing until double-sided was toggled, because a material first drawn solid is compiled with an `OPAQUE` switch that forces full opacity.
- **One undo step per glow-colour pick**, as for the main colour; each slider drag is one step.
- **Not done:** the angle limit, cut-out, reflection strength, shadows from lights other than the one sun (lights come next), shadows beyond 15 units.

## Lights (2026-11-14)

First half of the plan line "point / spot / directional lights; HDRI sky and environment; shadows, fog". The second half (environment, fog) is its own next step, because it is scene-wide settings and not objects.

- **Lights are scene objects**, with three new kinds (`directional`, `point`, `spot`) and a `light` section on the node (colour, intensity, range, angle, softness, cast shadow). `light` is `null` for every other object, so older scenes load unchanged. Because lights are ordinary objects, everything already built works on them: selecting, the gizmo, hide, lock, rename, duplicate, copy and paste, parenting, drag and drop in the scene list, undo and autosave. A light inside a parent moves and turns with it.
- **A light shines along its own -Z (its front).** A new light is aimed at the middle of the scene by `aimRotation` (pure, tested by turning the front vector back and checking it points at the target, including straight up and down). To aim it, rotate it with the gizmo; a target object is not exposed. Internally, directional and spot lights use a target one unit in front that moves with the object.
- **Markers.** A light is drawn as a small ball in its colour, plus an arrow (directional) or a wire cone showing the beam width (spot). The marker takes the clicks and gets the amber outline when selected. Markers do not cast shadows.
- **Strength units.** three.js measures a point or spot light in candela that fades with the square of the distance, but sunlight as a plain strength. So the ranges differ per kind (`MAX_LIGHT_INTENSITY`): 10, 300 and 600. Defaults were chosen to light a unit cube a few units away about as strongly as the built-in sun; to be tuned by eye.
- **The built-in sun and soft light stay** until the environment step, so an empty scene is not black. New lights add to them.
- **Shadows:** each light has a switch. Point lights start off (six shadow pictures each) and use smaller pictures. Many shadow-casting lights get slow: this is not limited yet.
- **Inspector:** lights get a "Light" section instead of Appearance and Surface (a light has no surface). `ValueSlider` (the slider with number box and reset) and `ColorRow` (swatch, hex, reset) were pulled out of the material controls so lights reuse them.
- **Not done:** a visible handle for the aim of a point light is not needed; a "look at" tool; light helpers for shadow areas; IES profiles; area lights; limiting the number of lights.

## Shadow fixes (2026-11-14)

The owner found the shadows "kinda bad", and worse after adding and moving a light. Causes found and fixed:

- **The shadow area of sunlight was never applied.** React Three Fiber sets `shadow-camera-left` and the others as plain numbers but never tells three.js to rebuild the shadow camera's projection, and three.js only does it by itself for spot lights. So for the built-in sun (and for my first directional light) the shadow area stayed at three.js's default, about 5 units each way: anything further out had no shadow. Now `useShadowCamera` sets near, far and the box and calls `updateProjectionMatrix`.
- **Two suns.** The built-in sun kept casting its own shadow next to the one from a light the owner added, so shadows crossed. The built-in sun now stops casting shadows as soon as the scene has a visible light of its own (it still lights the scene).
- **A directional light's shadow depended on where its marker stood.** The picture was taken from the marker, so moving the marker sideways made the shadows miss the scene. A directional light has only a direction, so now its shadow picture is taken from 30 units behind the middle of the scene along the light's direction (position set every frame in `LightObject`), and moving the marker changes nothing but where it is drawn.
- **No bias.** Surfaces shadowed themselves in stripes and acne. Every light now has `bias`, `normalBias` and a shadow `radius` (see `SHADOW_QUALITY`), and near and far planes that fit the scene instead of three.js's 0.5 to 500.
- **Shadow type.** `shadows` was on the default "soft" mode, which this three.js version (0.187) has removed; it fell back to the standard one with a console warning every frame. Now `shadows="percentage"` (the standard one), with softness from each light's `radius`.
- **Not done:** shadows beyond 15 units of the middle; contact shadows; a setting for the scene's shadow area (it belongs with the environment settings).

## Environment (2026-11-14)

Second half of the lights step: the world around the objects, as scene-wide settings (`scene.environment`, Zod defaults so older scenes load with the starting look; the schema version stays 1).

- **Where:** the right panel shows the scene settings when nothing is selected (like a World panel), instead of the old "nothing selected" hint. Undo covers every change; sliders and colour pickers are one undo step per drag.
- **Background:** a colour or a sky. The sky is a small canvas gradient (top, horizon, ground) used as an equirectangular texture, so it is drawn behind everything and can also be reflected. No image downloads.
- **Reflections:** off, "studio" (three.js's `RoomEnvironment`, built in code, run through `PMREMGenerator`), or the sky picture. Default is studio at strength 0.6: dark metal now has something to reflect, and every older scene looks a little brighter. The generated pictures are remade only when their kind or the sky colours change, not for strength or fog changes.
- **Per-object Reflection strength** (the postponed item from Surface and shading). three.js ignores a material's own `envMapIntensity` when the environment comes from the scene, so each shape material gets the environment picture itself (`envMap`) and `envMapIntensity` = its own strength times the scene's. Imported models keep their own materials and use the scene's environment and strength.
- **Fog:** linear fog (colour, start, full distance). Off by default.
- **Base lighting:** the always-on ambient light and sun are settings now (strength, sun on or off, sun compass direction and height). The sun still stops casting shadows once the scene has a light of its own (see "Shadow fixes"). `sunPosition` (pure, tested) turns direction and height into a position; the defaults reproduce the old fixed sun.
- **Not done:** a shadow-area setting for the built-in sun; HDRI files (they need the asset system and a licence check); a sun disc or clouds in the sky; per-object fog; camera objects (a separate item in the plan, they need a "view through camera" mode).

## Build the 3D editing tools before multiplayer (2026-11-14)

The owner wants to design trees, bushes and characters (NPCs) in the editor, and chose to do the editing tools first.

- **New order:** Phase 5 (what the tools need: mesh format, save and export) then Phase 11 (modifiers), 12 (scatter, splines, a plant generator, prefabs), 13 (edit mode), 14 (sculpting), 15 (characters); then Phases 6 to 10 (database, real-time collaboration, accounts, deployment). The phase numbers stay, the order changes.
- **Why it works:** the editor is single-user for now, so mesh tools do not have to be built on a shared document yet. **Cost:** later, edits to meshes must be made to work with the shared Yjs document (big meshes live outside it, as `ADVANCED-EDITING.md` already says), and per-user undo will need to cover mesh edits. Keeping mesh data in separate binary assets from the start keeps that cost low.
- **Added to the plan:** a **plant generator** (trees and bushes from settings such as trunk height, branches, leaf density and a random seed, built on splines, scatter and modifiers) in Phase 12, and **prefabs** (a saved, reusable group). NPCs that move are Phase 15 (modelling, skeleton, posing); animation and behaviour stay later.
- **First step:** Phase 11, modifiers, because it needs no new storage: the object keeps its shape and a short list of settings.

## Modifiers, step 1: segments, bend, twist, taper (2026-11-14)

First step of Phase 11. Non-destructive: an object keeps its plain shape and a short list of settings; nothing new is stored as mesh data.

- **Data:** `segments` (1 to 32) and `modifiers` (up to 8) on each node, both with Zod defaults (older scenes load with 1 and an empty list; schema version stays 1). A modifier is `{ id, type, enabled, axis, ... }` in a discriminated union: bend (angle -360..360), twist (angle -720..720), taper (amount -1..1). New kinds are added by extending the union. Only the built-in shapes support modifiers (`supportsModifiers`); models and lights do not.
- **The maths is pure** (`deformPoints` works on a list of x, y, z numbers, so it is tested without three.js): it measures the shape as it is when each modifier's turn comes, so the order matters (and the card has move up and down). Bend lays the shape along a circular arc and keeps its length along the centre; twist turns each slice in proportion to its place along the axis (right-hand rule, like three.js rotation); taper scales the two directions across the axis from 1 at the near end to `1 - amount` at the far end. A shape with no length along the axis (a plane edge-on) is left alone. Tested with exact points (an arc's end, a quarter turn, a half-size top), and for the order.
- **Rendering:** `buildShapeGeometry` makes the plain shape with the chosen segments and, if any modifier is on, moves its points, recomputes normals and bounds (needed for clicking). It is rebuilt only when kind, segments or modifiers change (`useMemo`), and the old geometry is freed. Cost grows with segments; a cube at 32 segments is about 6,000 points, which is fine.
- **Segments:** apply to cubes (all three directions), planes, cylinders and cones (along the length); a sphere is already cut finely and ignores it. Round shapes have a fixed 32 pieces around.
- **Inspector:** a "Shape" section with Segments, then one card per modifier (on / off, move up, move down, remove, axis, one slider), and the Add buttons. Slider drags are one undo step; each value has a reset button. `ValueSlider` got a `min`, because angles go negative.
- **Smooth shading:** normals come from the faces (`computeVertexNormals`). A cylinder or cone shows a faint seam where the round side meets itself, because the points there are doubled; merging them is a later improvement.
- **Not done:** Stretch, Noise, Mirror, Array, Subdivide (step 2); Apply, which bakes the result into an editable mesh (step 3, needs the mesh format from Phase 5); modifiers on imported models; limit lines or a gizmo to drag the bend.
- **Axis clarity (same day, after the owner asked):** one modifier still works along ONE axis (a per-axis row set would hide that a bend has two directions, the one it runs along and the one it curves towards, six combinations). Instead the card is made clearer: the axis buttons are coloured like the axes in the editor (X red, Y green, Z blue, the `--color-ed-x/y/z` colours), the card title shows the axis ("Bend · Y"), a plain sentence under the title says what it does (`describeModifier`, pure and tested, with axis names such as "Y (up)"), a Duplicate button puts a copy right after the card so a second bend along another axis is one click (`duplicateModifier`), and a tip under the Add buttons says each modifier works along one axis. Several of the same kind are allowed (up to 8) on purpose.

## Modifiers, step 2: stretch, noise, mirror, array (2026-11-14)

- **Four new kinds** in the same union (`stretch`, `noise`, `mirror`, `array`); old scenes and the three earlier kinds are unchanged. Subdivide is not here: it needs real mesh topology work and belongs with the editable-mesh step.
- **The pipeline now carries triangles.** `deformMesh` takes `{ positions, indices }`. Bend, twist, taper, stretch and noise only move points (the triangles stay); mirror and array add points and triangles. `deformPoints` stays as the points-only wrapper used by the earlier tests. In the web part `buildShapeGeometry` writes the new points and triangles back, clears the material groups, drops the picture coordinates (`uv`) when the number of points changed, and recomputes normals.
- **Mirror** copies the shape reflected through the middle plane of the axis (the origin of the object, not the middle of the shape) and reverses the order of each copied triangle's corners, because a reflection turns triangles inside out. To mirror an off-centre half, build the half off-centre. A "merge points on the plane" option and "only keep one side" are later options.
- **Array** puts the original first and the copies further along the axis, `spacing` times the shape's length apart. It measures the shape as it is when its turn comes, so an array after a stretch repeats the stretched shape.
- **Noise** is smooth "value noise" from a small repeatable random function (a hash of the grid corner and the seed, blended with smoothstep); the push depends only on where a point is, so points on the same spot (cube corners, cylinder seams) move together and no gaps open. Strength is a fraction of the shape's biggest size, so it behaves the same on a small and a large shape. Tested for repeatability, the size limit, smoothness and twin points.
- **Limit:** a modifier that would make more than 400,000 points is skipped (the card stays, nothing happens), so a high Segments cube with a 20-copy array cannot freeze the editor. There is no message in the Inspector for that yet.
- **Inspector:** one table (`SLIDERS`) lists each kind's sliders, so adding another kind is a data change; the axis buttons are hidden for noise (it has no axis), and stretch has a "Keep volume" switch. Every value has a reset button.
- **Not done:** Subdivide; Apply (bake into an editable mesh); a message when a modifier is skipped for too many points; mirror options (merge, one side only); noise that follows the surface direction (it moves points in x, y and z independently now).
- **Mirror needed an offset (found in testing).** Mirroring through the origin made a plain cube, which is centred there, land exactly on itself, so nothing seemed to happen. Mirror now has an **Offset**: the plane stands that many shape-lengths from the origin along the axis (default 0.5, at the side of a centred shape, so the flipped copy sits beside it; 0 is the old behaviour, through the origin; range -3 to 3). The copy is also useful once the shape is asymmetric (taper then mirror gives a spindle). A true "symmetry while editing" comes with edit mode and sculpting.

## Save and open scene files (2026-11-14)

First piece of the foundation for the editing tools (Phase 5): scenes can leave the browser.

- **A container, not a zip and not one big JSON.** Layout in `docs/editor/SCENE-FILE-FORMAT.md`: letters, version, header length, a JSON header (the scene and a list of the model files), then the model files as raw bytes. A zip would need a library (and its own security checks for odd paths and sizes); base64 inside JSON makes a 50 MB model 67 MB and slow. The container is about 60 lines, easy to check completely and easy to read from a server later.
- **Everything about the scene is in the header** and goes through the same `sceneSchema` as the autosave, so a file from an older version fills in new settings with defaults, and bad values are refused with the place they are wrong. Old files keep opening; a newer file in an older app says "update the app".
- **Nothing in the file is trusted.** Size limit before reading; every length checked against the file; each model must be a real GLB; and (in the web part, because it needs a hash) each model file must match its id, which is the SHA-256 of its contents. A file that fails any check changes nothing.
- **Open replaces the scene.** It asks first, because it cannot be undone (the undo history is cleared, like the first load); the current scene can be saved as a file first. The autosave then saves the opened scene as usual. Merging a file into the open scene is not done.
- **Drop and button.** Open (top bar) and dropping a `.sceneroom` file on the 3D view both go through `openSceneFromFile`; Save (top bar) and Ctrl or Cmd + S download the file. Messages use the bar over the 3D view.
- **Tested** by saving a scene with a model, clearing the editor, swapping in an empty model store (a fresh browser), and opening the file: the scene, the model file, the notes and the settings all come back. Also: bad files, a model file that does not match its id, a missing model file (it opens, models show as red boxes), a declined question, and dropping.
- **Not done:** a file name for the scene (it still says "Untitled scene"), remembering the last file, a "save as" with a chosen name (the browser decides where the download goes), merging a file into the open scene, export to GLB for other programs (next), saving to the cloud (Phase 8).
- **Big models and file size (decided with the owner):** a scene file is as big as the models inside it (about 250 MB at the limit; most free models are 1 to 10 MB, and a model used many times is stored once). The real fix is cloud storage in Phase 8: models upload once and scenes only point to them, so scene files stay tiny and sharing is a link. Until then the limits stay as they are. Ideas kept for later if they are needed before Phase 8: "Save without models" (scene only, a few KB; models taken from the browser if present), gzip with the browser's `CompressionStream`, and reading the file in pieces to save memory.

## Export to GLB (2026-11-14)

- **A clean scene, not the screen.** `buildExportScene` builds a fresh three.js scene from the scene data (not the live canvas, which holds light markers, outlines, the grid and the shadow ground) and `GLTFExporter` (in three.js's own `examples/jsm`, no new package) writes it as a `.glb` with positions, rotations and scales per object (`trs: true`).
- **What is written:** the hierarchy; shapes with their modifiers APPLIED (a bent tube is exported bent: the geometry comes from `buildShapeGeometry`, the same function the screen uses, so the two cannot drift apart); a standard material per shape (colour, roughness, metalness, glow colour and strength, opacity as `BLEND`, double-sided); flat shading as faceted triangles (a glTF material has no flat-shading switch, so each triangle gets its own points); the three kinds of light (`KHR_lights_punctual`, aimed along the object's front, which is how glTF aims lights too); imported models (a copy of the loaded file inside the object, shifted by `modelOffset` like on screen).
- **What is left out, and said so in the message after the export:** hidden objects; models whose file cannot be loaded; and, because a GLB cannot hold them, the background, fog, reflections and the built-in sun and ambient light. A reflection strength per object is also not written.
- **Units of light:** the numbers go out unchanged. three.js uses physical units for point and spot lights (candela) and a plain strength for sunlight, and glTF's light extension uses the same units, so they should look similar in other programs; programs differ in their own exposure, so a Unity scene may need its light intensities tuned.
- **Tested for real**: the tests write a GLB and read its JSON back (the exporter needs a browser's `FileReader`, so the test supplies a small stand-in): hierarchy, transforms (a quarter turn becomes the right quaternion), hidden left out, material values, bent geometry bigger than plain, faceted triangles, the three lights with their cone angle, a model whose file is missing, and that freeing the export scene does not free a model's own parts (they are shared with the screen).
- **Not done:** export of only the selected objects; textures (there are none yet); animation; saving the glTF as separate files (`.gltf` + `.bin`); a "bake" option that merges everything into one mesh; reading back what was exported (import of a whole scene GLB is the import of a model, not a scene).

## Editable meshes, step 1: the foundation (2026-11-14)

The first of the "foundation" decisions in `ADVANCED-EDITING.md`, built so that everything after it (edit mode, sculpting, the plant generator, characters) has somewhere to stand.

- **A new object kind, "mesh".** Its points and triangles are NOT in the scene JSON: the object holds an `assetId` and the data is a separate binary blob (layout in `docs/editor/SCENE-FILE-FORMAT.md`), stored by `assetStorage` (IndexedDB) next to imported model files, under the fingerprint (SHA-256) of its bytes. The asset record (`type: "mesh"`, triangles, box) is in `scene.assets`. This reuses everything the models already had: storage, the file format, fingerprint checks, copy and paste (copies share the blob), autosave.
- **A stored mesh never changes.** An edit makes a NEW blob under a new id and the object points to it; the old one stays. That makes undo cheap with no new machinery: the undo history holds scenes, and a scene only holds the id. The price is memory: every version stays in storage. Two things limit it: meshes that no object uses are not saved in a file (`pruneUnusedMeshAssets`), and a clean-up of unused versions in the browser's storage is still to do. **Per-stroke undo by difference** (store only the points a sculpt stroke changed) is still needed for sculpting and is NOT built; the plan is unchanged.
- **Apply modifiers and Convert to mesh** (the same action, named by whether modifiers are on): `bakeNodeToMesh` builds the geometry the object looks like now (`buildShapeGeometry`, or the mesh with its modifiers), copies out its points and triangles (`geometryToMesh`), stores them, and the store turns the object into a mesh IN PLACE (`bakeToMesh`: same id, position, parent, children, colour and surface; modifiers and segments cleared). One undo step brings back the shape and its modifiers. A mesh can get modifiers again and be applied again, making a new version.
- **Modifiers work on meshes too** (`supportsModifiers` is true for shapes and meshes): the mesh's own points are never changed; the modifiers are applied on top, and Apply bakes them in. Segments do not apply to a mesh (it has its own points).
- **Showing a mesh:** `MeshGeometry` reads the data once (cached, since it never changes), builds the geometry with normals computed from the triangles, and frees it when it changes. While it loads, nothing is drawn; if the data is missing or damaged, a plain box stands in and the Inspector says the record is missing.
- **In files and exports:** a mesh travels in the `.sceneroom` file like a model (checked on opening: layout, sizes against the header before allocating, finite numbers, triangles inside the point range, fingerprint) and is exported to GLB like any shape, with its modifiers applied. It is not listed in the Assets tab (the tab is for imported models).
- **Flat shading** still works on a mesh (it is a material setting). Normals are not stored, so a baked cube keeps its sharp edges because its corners are separate points, as before.
- **Not done:** edit mode (select and move points, edges, faces), a clean-up of old mesh versions in the browser's storage, undo by difference, UV coordinates (there are no textures yet), merging touching points (the "open edges" 3D-printing check from the GLB test), a "Make a copy of the mesh" that does not share data (not needed: data never changes).
- **Bug found in testing, and why an object must never have an empty geometry:** selecting an object and pressing Apply crashed the whole 3D view ("Cannot read properties of undefined (reading 'count')"). The selection outline (drei's `Outlines`, whose default `angle` is π) works out smoothed normals with `toCreasedNormals`, which needs a `position` attribute; while a mesh's data was being read, `MeshGeometry` rendered nothing, so the object had three.js's default EMPTY geometry. Now it shows `PLACEHOLDER_GEOMETRY` (one triangle with no area, shared, never disposed) while loading. The same would have crashed a reload with a mesh selected. **Rule for new object kinds:** an object that is drawn with the outline must always have a geometry with points. `meshGeometry.test.tsx` mounts the real components in React Three Fiber with a stand-in for the WebGL renderer and checks every mesh through the swap, the loading moment, missing data and a missing id; with the fix removed, 4 of its 5 tests fail with the exact error.
- **Clearer button and a record (after the owner found the two names confusing):** the Inspector button is now ONE fixed label, **"Make mesh"**, at the TOP of the Shape section (it used to be "Apply modifiers" or "Convert to mesh" at the bottom, where each new modifier card pushed it out of sight). A plain line under it says which case this is: with modifiers on it names them and says they are baked in for good; without, that the shape becomes points and triangles. Pressing it still makes the mesh either way; modifiers only change what the shape looks like when it is made. A mesh with nothing to bake does not show it.
- **A written record of how a mesh was made.** The sliders are gone after baking, so the values are written into the mesh's notes (`note` on its asset record, shown in the Inspector under "How it was made"): `Made from a cube (12 segments)` and `Applied: Bend along Y 45°, Twist around Y 90°` (only modifiers that were switched on, in order; `summariseModifiers`, pure and tested). Making a mesh from a mesh adds a new "Applied" line below the old ones and does not repeat where it came from; when the 500-character limit is reached the oldest lines go first (`appendNoteLine`). The record is part of the scene, so it is saved in the `.sceneroom` file. It is a record only: the values cannot be changed afterwards (Undo right after is the way back). Keeping the original shape and modifiers inside the mesh for a "Back to modifiers" button was considered and not done.

## Edit mode, step 1: select and move points (2026-11-14)

The first piece of Phase 13. What it does: Tab (or the Inspector's "Edit points" button) on a shape or mesh shows the wire lines and a dot on every point; click, Shift + click or Ctrl-drag a box to select points; the move handle appears on them; dragging reshapes the mesh live; letting go stores the result.

- **A shape is made into a mesh first** (`startEditing` bakes it with the same action as "Make mesh", so the sliders it had are baked in and noted). A mesh with modifiers on it is refused with a message saying to bake them first: the points on screen would not be the stored ones. Locked objects and lights are refused.
- **Edit mode is screen state** (`editStore`: which object, which points), not scene data: not saved and not in undo. It ends by itself (`watchEditMode`) when the edited object is no longer the one selected object, is deleted, or stops being a mesh (Undo of the conversion). Edits and their Undo keep the same object selected, so they do not end it (tested).
- **The overlay is drawn on the mesh object itself and shares its point list.** `buildEditOverlay` adds lines (the unique edges, `meshEdges`) and dots as children of the mesh, using the very same position attribute as the mesh geometry. Moving a point on the mesh therefore moves the line end and the dot with no extra work; only the dot colours are the overlay's own. The overlay takes no clicks (its `raycast` does nothing) so it does not get in the way of the pointer or of the right-click menu.
- **Dragging is live, storing is on release.** While the handle is dragged, `moveSelectedLive` writes `start + delta` into the geometry's own point list (always measured from where the points were when the drag began, so there is no drift) and recomputes normals and bounds. On release `commitMeshPositions` stores the points as a NEW mesh version (same triangles, same name and notes) and `replaceNodeMesh` makes the object use it: ONE undo step "Move point" or "Move N points". Storing the same points again makes no step. Undo and Redo just swap the id; both versions stay in memory, so either is shown at once.
- **No flash after an edit.** A stored or re-read mesh is also kept in a plain map (`peekMeshData`), so `MeshGeometry` has the new geometry in the very same render instead of showing the loading placeholder for a frame (a mesh with nothing to draw would also lose its selection outline).
- **Screen maths is pure and tested** (`packages/shared/src/meshEdit.ts`): nearest point to a click, points inside a box, what a click or a box does to the selection (with Shift), the middle of the selection, translating from the start. Only the projection of points onto the screen uses three.js (`projectPoints`).
- **Picking ignores hidden-ness on purpose.** Points are drawn without a depth test (you can see and click points on the far side) and picking uses the screen position only, so what you can see is what you can pick. Selecting only the visible side (as other modelling programs do by default) is a later option.
- **Keys while editing:** Tab and Escape leave; A selects all points; undo, redo and save work as usual; the keys that act on whole objects (delete, duplicate, copy, cut, paste, add, lock ...) do nothing, so Delete cannot remove the object you are editing. The object-level move handle is hidden for the edited object, and a click on its surface does nothing (so Shift + click cannot toggle it out of the selection and end edit mode). A click on empty space only clears the point selection.
- **Tested:** all the pure maths; starting, refusing and leaving edit mode; ending by itself; storing an edit and its Undo and Redo; the overlay (shared points, colours, no clicks, dispose); projection with a real camera; live moves; and, in a React Three Fiber test with a stand-in renderer, that a new stored version is shown at once with the outline on it and the overlay can be put on it again. **Not tested here:** the move handle itself and the mouse picking (they need a browser: the handle is drei's `TransformControls`).
- **Not done:** selecting edges and faces (points only), rotate and scale of selected points, delete / extrude / inset / bevel / loop cut, mirror editing, selecting only visible points, soft selection, undo by difference for very big meshes, a point-count readout (the bar shows triangles).

## Edit mode, step 2: turn, scale, delete, extrude, select faces (2026-11-14)

- **Bug fixed first: points on the same spot move together.** In step 1 a click picked ONE point, but a cube corner is three points (one for each face, so faces can have sharp edges) and a cylinder seam is two. Moving one tore a gap in the surface. `weldGroups` finds the points that sit on the same spot (a grid of 0.0001 units; copies made by three.js are bit-for-bit equal) and a click now selects, adds or removes the whole spot (`selectionAfterWeldedClick`). Box select needed no change (points on one spot project to the same pixel).
- **Turn and scale** use the same W / E / R keys as for objects. All three modes go through one path: the change of the handle in the 3D view is turned into a matrix in the mesh's own space (`inverse(object) * change * object`, so a turned, scaled or parented object works) and applied to the selected points measured from the start of the drag (`transformSelected`, tested with translate, scale around a pivot, a quarter turn, and no drift).
- **Delete** removes the selected points, every triangle that uses any of them, and the points nothing uses any more, then renumbers (`deletePoints`). The points on the same spot are included first, so no stray point is left behind. It refuses to delete everything. The Delete and Backspace keys do this in edit mode and NEVER delete the object.
- **Extrude** (Shift + E or the button) works on faces: a face is a triangle whose three points are all selected. The faces are copied and pushed `0.25 x size` along their average direction, the copy becomes the new face (and the new selection, so you can drag it further or extrude again), the old position gets walls on the edge of the group, and neighbouring faces stay (`extrudeFaces`). The edge of the group is found by SPOT, not by point number, so the join between two selected faces made with separate points gets no wall. The walls get their own points so they have sharp edges. Checked with exact geometry: every wall faces away from the group (the sign of its normal against the middle of the face), a cube side becomes a taller box with the right triangle counts, and an extrude of an extrude works.
- **Alt + click selects a whole flat face** (`flatFacePoints`): the triangle under the pointer plus every connected triangle in the same plane (within 1 degree), walking across shared edges by spot. A cube side is its two triangles; a subdivided plane is all of it; a round surface is just the triangle. It uses a three.js raycast against the edited mesh, so it picks the face you can see. This was added because boxing a face in a see-through view is clumsy and extrude needs whole faces.
- **Locked objects:** if the object is locked while it is being edited the handle is hidden and extrude and delete say so (found by a test: they used to report success and do nothing).
- **Each operation stores a NEW mesh version** (`commitMesh`, which also covers changed triangles) and is one undo step with a clear name ("Extrude", "Delete 12 points", "Rotate 4 points"). After an operation the points are numbered again, so the selection is set from the operation's result.
- **Not done:** selecting edges, selecting only the visible points, inset, bevel, loop cut, knife, merge or weld points on purpose, bridge, fill a hole, flip normals, mirror editing, an extrude that follows the normal while dragging in one go (extrude and drag are two steps), a numeric distance for extrude.

## Plant generator, step 1: trees, pines, bushes and forests (2026-11-14)

The first piece of the plant generator planned for Phase 12 (the owner wants to design trees, bushes and later NPCs).

- **A plant is an object kind, "plant", with a `plant` section of numbers (and no shape).** Like a modifier, the settings are saved and the shape is worked out from them, so everything stays editable and tiny: a scene with a hundred trees saves a hundred short lists of numbers. Old scenes load with `plant: null`.
- **The generator is pure and seeded** (`generatePlant` in `packages/shared/src/plant.ts`): the same settings always give exactly the same plant (tested point for point), another seed grows a similar but different one. It uses a small repeatable random generator (mulberry32). It returns two meshes, the wood and the leaves.
- **How it grows.** The trunk is a short chain of points whose direction wanders a little (crookedness) and, for branches, leans down or up (droop). Branches start along the middle and outer part of their parent, spread round it by the golden angle (so they do not line up), tilted by the branch angle, shorter than the parent (and shorter near the tip), up to 3 generations. Each branch is a round tube whose rings are carried along without twisting; the tip is closed with a point and the trunk's base with a flat cap. Leaves sit at the tips of the last generation of branches and, with higher density, a little way back from them. Leaves are either faceted lumps (an icosahedron, 20 triangles, turned and squashed at random) or flat crossed cards drawn from both sides (the back has its own points so it lights correctly).
- **Three starting kinds** (`PLANT_PRESETS`): tree, pine (tall, drooping layers of short branches) and bush (low, many branches from the ground). They are only starting numbers: the kind buttons in the Inspector set the numbers and trunk colour and keep the seed; every number can be changed afterwards.
- **Two colours, one surface.** The trunk uses the object's own colour, the leaves their own `leafColor`; roughness, metalness, glow, opacity and shadows are the object's (shared with shapes through the new `SurfaceMaterial` component). New plants start with flat shading, which suits the lumps.
- **Forests (`Scatter copies`).** `scatterSpots` picks spots in a circle by throwing darts and keeping those far enough from the others (fewer if the circle is crowded), with a turn, a size within the variation, and a seed of its own for each copy; `scatterPlants` adds the copies as ordinary plant objects around the original, in the same parent, as ONE undo step. A copy is a full plant object, so it can be moved, restyled or deleted on its own. Copies cost their own generation (about 2 ms each).
- **Make mesh turns a plant into editable meshes** (`bakePlantToMeshes`): the object becomes the wood mesh in place (position, name, colour, children kept) and a new mesh object holding the leaves is added INSIDE it at its origin, in the leaf colour, so they move together. The plant settings are gone afterwards; the notes of each mesh record the seed and size. One undo step brings the plant back. A bug found by the test: the new leaves object copied a cube's starting height (half a unit up), so the leaves would have floated; it now starts at the wood's origin.
- **Export to GLB:** a plant is exported as two meshes, "<name> wood" and "<name> leaves", each with its own colour; no leaves means only the wood.
- **Inspector:** a "Plant" section (kind buttons, seed with a "new random seed" button, trunk, branches, leaves, colours, roughness and metal, detail, forest, make mesh), every value with its own reset button.
- **Tested:** the generator (determinism, valid meshes, height and width, more levels or branches make more triangles, the tubes and lumps face outwards, caps, leaves only near the top, presets differ as expected), the clean-up of settings, scatter (inside the circle, spacing, size range, unique seeds, crowding, deterministic), the store actions and Undo, baking, saving and reopening a forest, GLB export, and, with a stand-in renderer, that a selected plant with its outline keeps valid geometry through changes (the area that crashed before).
- **Not done:** leaves that follow the branch direction (lumps are placed, not turned to face anywhere), seasons or wind, a trunk base flare or roots, other kinds (palm, willow, cactus), growing along a curve you draw (needs splines), level of detail for big forests (every tree is its own object and its own geometry; hundreds will be slow), wood bark colours that vary, and NPCs (Phase 15).

## My plants and Randomise (2026-11-14)

The owner asked whether a user can create their own tree. They already could (sliders, then Make mesh and edit mode); what was missing was keeping a designed plant and rolling variations.

- **Save as my plant.** The Plant section has a name box and a Save button. It keeps the plant's numbers and trunk colour (NOT the seed: each new one gets its own, so a saved "oak" grows differently every time) under a name. Saved plants show in the Add menu's Plants tab under "My plants", one click to add, with a trash button to forget one. Saving a name that is already used (ignoring capitals) REPLACES it, so tuning and saving again updates it instead of piling up copies. At most 24; the oldest are dropped.
- **Kept in the browser, not in the scene.** The list is in `localStorage` (`sceneroom.plants.v1`), so it is there in every scene and after a reload. It is NOT in the `.sceneroom` file: a scene always carries the numbers of the plants in it, so it opens correctly anywhere; only the convenient list of saved ones stays in the browser. (When prefabs arrive with the Assets tab, a saved plant can also travel with a scene.) The list is outside data, so it is checked when read: items that are not valid are dropped and the rest kept, a list that is not a list gives an empty one, duplicates are ignored, and storage that is blocked, full or damaged never crashes anything (the list still works for that visit).
- **Randomise.** One button that varies the shape numbers by up to a quarter and picks a new seed (`varyPlant`, pure, seeded by a random number from the button so each press differs, and tested: same stream gives the same variation, always inside the allowed ranges even from the extremes, a pine stays tall and drooping after many presses, 50 presses in a row still make valid plants). Levels, sides, rings, leaf style and colours are kept because they change how heavy or how styled the plant is, not just its shape. One undo step.
- **Not done:** renaming a saved plant (save under the new name and forget the old); saving the seed too; applying a saved plant to a plant already in the scene (add a new one instead); sharing saved plants between browsers or with other people (needs prefabs and accounts); a preview picture in the list.
- **Randomise drifted towards small plants (found by the owner), fixed two ways.** (1) The size factor was `1 + or - 0.25`; those do not cancel (x 1.25 then x 0.75 is x 0.94), so every press leaned smaller and, with the minimum height of 0.2 clamping the result, plants piled up near 0.3 to 0.4. Sizes are now multiplied by `1.25 ^ (-1..1)` (between 0.8 and 1.25), which balances out (tested: the average of the logarithms over 4000 variations is within 0.01 of 0). (2) Even a balanced chain of variations is a random walk (measured: 60 presses from height 3 ranged from 0.2 to 27), so each press is now a variation of the plant the button STARTED from, not of the last result (`createPlantRandomiser`): 60 presses stay between 2.4 and 3.75 with a median of 3.06. A new starting plant is taken as soon as the plant is not what the last press made (a slider, a kind, Undo). Measured for the record: the old rule gave a median of 1.43 after 60 presses from 3, with many at the 0.2 minimum. Tests: 1000 presses never go below 2.4 and the average stays within 5% of the start; every press stays within the range of the starting plant; a value already at an end stays valid; changing a slider or using Undo starts from the new plant.

## Characters, step 1: a skeleton you can pose, NPCs and crowds (2026-11-14)

The first piece of Phase 15, for the owner's goal of designing NPCs.

- **A rigid skeleton, not skinned skin.** A character is a 16-bone humanoid skeleton (hips, spine, neck, head, and for each side an upper arm, forearm, hand, thigh, shin and foot) with low-poly body parts attached to the bones. A part follows its bone exactly, like a robot or a game character of the early 3D days. Smooth skinning (skin bending over a joint, with weights per point) is a much bigger step and is NOT done; rigid parts with a ball at each joint (so a bent elbow has no gap) look right for the low-poly style and give a real bone hierarchy to export. Unity and Blender can animate the exported bones.
- **A character is an object kind, "character", with a `character` section of numbers (and no shape)**, like a plant: proportions (height, build, head size, leg and arm length), hair, sleeves and trousers, five colours, and a pose. The body is worked out from them (`buildParts`, pure: 18 parts, about 900 triangles, 0.5 ms). Old scenes load with `character: null`.
- **The pose is three angles per bone: swing, out, twist, in degrees**, with signs chosen so that a positive number means the same on both sides of the body (swing = forwards, out = away from the middle, twist = outwards; a knee bends with positive, a foot lifts its toes). Each bone has a range of what its joint can do (`BONE_MOTION`), so a knee cannot bend backwards: the pose is cleaned to those limits when it is changed and when it is read. So the same numbers on the left and right bones give a mirror image (tested), which makes symmetric poses easy and "Copy to the other side" trivial.
- **Maths and drawing agree exactly.** Bones are matrices (`boneMatrices`: a bone's matrix is its parent's, then a move to its joint, then its turn, in three.js's "XYZ" Euler order). The 3D view draws each bone as a nested group (`CharacterObject`), so posing is only a change of rotations and the geometry of the body is NOT built again (tested: the same geometry objects before and after a pose change; a pose change costs 0.05 ms). A test builds the same groups with three.js itself, in every pose preset and in random poses within the limits, and compares every bone's world matrix with ours to 9 decimals, so what is drawn, baked and exported cannot disagree.
- **Pose directions are tested with the joints' places in space**, because they are easy to get wrong and hard to see by eye: a T-pose puts the hands out to the sides level with the shoulders at the arm's length, on both sides; swinging an arm forwards moves the hand towards +z; an elbow bends the hand forwards; a knee bends the foot backwards; walking puts the left foot ahead of the right; sitting puts the knees forward at hip height; raising an arm out reaches above the shoulder; turning the head moves nothing below it.
- **Standing on the ground.** With "Stand on the ground" on (the default) the body is lifted or lowered so its lowest point is at height 0, whatever the pose: a sitting character lowers its hips onto the ground, and a character with a lifted foot is held by the other. It is calculated from the posed points (`groundLift`).
- **Looks and poses.** Four kinds (Person, Child, Stocky, Tall; a kind button keeps the pose) and six poses (Stand, T-pose, Wave, Walk, Run, Sit), all only starting numbers. The pose controls: a pose button, or pick any bone and set its swing, out and twist (a channel a joint cannot do has no slider), "Copy to the other side", "Reset pose". A "Show skeleton" switch draws the bones and joints over the selected character (a view aid kept in `characterViewStore`, not saved and not undoable).
- **Randomise look and crowds.** Randomise picks colours from natural palettes (skin tones, hair colours, clothes), a hair style, sleeves and trousers, and changes height and head size by up to 12% (by a factor that balances up and down) and build a little. It is anchored like the plant Randomise (every press varies the character you started from), after the owner's drift report for plants. "Make a crowd" puts copies around the character using the same dart-throwing spots as forests, each with its own randomised look, size and turn and the SAME pose, as one undo step; every copy is a full character object.
- **Make mesh** bakes the pose into points (`bakeCharacter`): the skin mesh becomes the object itself and a mesh for each other colour (hair, shirt, trousers, shoes, eyes) is added inside it at its origin, in that colour. The skeleton and the sliders are gone afterwards; the notes record how many bones were posed. One undo step.
- **Export to GLB** writes a real bone hierarchy: a node for every bone (named like the bone: `hips`, `upperArm.L` ...), at its joint, turned by the pose, with the body part meshes as children, each in its own colour. The hips carry the ground lift. Other programs can rotate `upperArm.L` and the arm turns. It is rigid parts on bones, NOT a skinned mesh (no skin or weights are written).
- **Tested:** the maths (skeleton, every part is a closed outward-facing shape by its signed volume, each pose direction, the ground lift, symmetry, baking, settings clean-up, randomise without drift, crowds), the three.js comparison above, the 3D view with a stand-in renderer (nested groups, parts and colours, no rebuild on a pose or colour change, sitting grounded, selection box, skeleton overlay), the store actions and Undo, Make mesh, saving and reopening a crowd, and the GLB hierarchy. A bug found by a test: the limb tubes ran downwards and came out inside-out (negative volume), now built as upward tubes with their ends swapped.
- **Not done:** skinned meshes and weights; animation (a timeline, walk cycles, retargeting: planned as a separate later project); morph targets and face expressions; clothes other than sleeves and trousers; fingers; a base mesh to sculpt from; reference images; picking a bone by clicking it in the 3D view; inverse kinematics (drag a hand and the arm follows); saving your own characters like "my plants"; level of detail for big crowds (every part is its own mesh: 60 characters is about 1,100 meshes).

## Product direction: friendly AND professional (2026-11-14)

The owner wants professionals to use SceneRoom too, and wants it to be much friendlier than Maya or Blender while keeping the advanced features. Recorded in `PLAN.md` ("Product principles" and Phase 16) and here.

- **The rule: easy by default, deep on demand.** The first thing a new user sees must work with no manual and produce a result in minutes; every professional feature must still be reachable, never hidden behind a missing option. Depth is added as folded "advanced" areas, shortcuts, numbers you can type, a command palette and keymap presets, not by making the first screen harder.
- **A checklist every new tool must meet before it is called done:**
  1. **Discoverable:** a visible button or menu entry with a tooltip in plain words (what it does, then the shortcut), and a line in the mode's hint bar.
  2. **Reachable by keyboard:** a shortcut shown in the tooltip, listed in the controls table; and (once it exists) an entry in the command palette.
  3. **Undoable:** one undo step with a clear name ("Extrude", "Delete 12 points"); never an action that cannot be taken back without a confirmation.
  4. **Safe:** nothing is lost silently; a refused action says why in plain words and what to do; heavy actions warn first.
  5. **Sensible defaults and resets:** it works with no settings changed; every changeable value has a reset button (an existing rule) and its default is in `TUNING.md`.
  6. **Consistent:** the same key and the same gesture mean the same thing everywhere (W / E / R move, turn, scale; Escape leaves; Tab changes mode; Shift adds to a selection; Alt picks a whole element); a mode always shows how to leave it.
  7. **Plain words with the professional term:** the label a beginner understands, and the standard term where a professional would look for it ("Loop cut: add a ring of edges"); never jargon alone.
  8. **Fast and forgiving:** no tool freezes the page; long work shows progress; previews while dragging.
  9. **Tested with exact checks** (as for geometry and poses) and with a message for every failure case.
  10. **Precise when needed:** numeric entry, snapping and a way to be exact, even if the default is by eye.
- **Where we are strong, and why it matters to professionals:** non-destructive building (modifier stacks, generators, meshes that are never overwritten), undo everywhere, real-time multiplayer (planned), nothing to install, and clear errors. **Where we must not pretend:** Maya and Blender have decades of tools (animation, simulation, rendering, UVs and texturing, scripting). The aim is the 20% of features that give 80% of the value, done well, plus standard file formats (glTF, FBX, OBJ, USD) so professionals can use SceneRoom next to their usual tools instead of instead of them.
- **Edit mode order (decided with this):** a topology layer first (welded points, edges with neighbours, quads from coplanar triangle pairs), because edge loops, loop cut, bevel, inset, bridge, mirror editing and subdivision all depend on it; then edge selection and edge loops (Alt + click an edge); then loop cut; then the other modelling tools; then selection power tools; then UVs and difference-based undo (see `PLAN.md`, Phase 13, steps 3 to 8).
- **Risks, stated plainly:** (1) scope: this is a very large product and the order of work must keep it usable at every step; (2) loops on triangle meshes are only reliable where quads can be found, so meshes made of arbitrary triangles (some imports, sculpts) will not have loops until a remesh tool exists; (3) friendliness is a design discipline, not a feature: it is checked tool by tool with the list above, and by watching a new person use the app.

## Project structure: projects, scenes and components (2026-11-16)

The owner described the shape of the whole app: **a project, in which many people work; a project holds several scenes** (for example one to create NPCs, one for buildings, one for the environment, and one that puts everything together). Recorded in `PLAN.md` ("Product structure" and Phase 5b).

- **Project, scene, library.** A project owns its members (with roles), its scenes and a shared library. Scenes are independent documents; the library holds what scenes share: model and mesh files (already stored by a fingerprint of their contents, so a file used in five scenes is stored once), saved plants and characters, materials and components. Today's single scene, the file format and autosave are the special case of a project with one scene.
- **How scenes are put together: components with linked instances (decided).** Three ways were weighed. (1) COPY objects from one scene to another: simple, but a later change to the NPC must be repeated by hand everywhere. (2) Make a whole scene an object inside another scene: coarse, and you cannot pick one NPC out of a crowd scene. (3) **Publish any object or group as a component and place linked instances of it** (chosen): what Unity calls prefabs, Maya references and Blender linked libraries, which is what professionals expect. An instance has its own place, turn and size, can be unlinked into a copy, can jump to its source ("Open source") and, later, can override a colour or a pose. Rules that must hold: a scene can never contain itself (checked directly and through other scenes); deleting a component that is in use asks first and says where it is used; the instance must keep rendering if its source scene is not loaded.
- **Why this comes BEFORE the database and multiplayer, and even before more edit tools.** It decides how saving (a project, not a scene), undo (history per scene), assets (a shared pool) and later collaboration (one shared document per scene, plus one for the project) are organised. Built later it would mean changing the store, the file format, autosave, export and all of the tests under the feet of every new feature. Built now it is local-only and cheap. The plan therefore gets a Phase 5b, "Projects and scenes (local first)", with four steps: several scenes with their own history; project files (format version 2; old files open as a one-scene project); components and instances; project-level tools.
- **Per-scene undo, per-project assets.** Each scene keeps its own undo history and selection (switching scenes does not mix them); the file pool is shared; an operation that changes the project (delete a scene, publish a component) is its own undoable step in a project history. The collaboration design follows: one Yjs document per scene so people building different scenes never clash, and a small project document for members, the scene list and the library.
- **Roles.** Owner (everything, including members and deleting the project), editor (edit scenes and the library), commenter (comment only), viewer (look only). Enforced on the server (Phase 6 and later); locally there is one owner.
- **Templates.** A new scene can start from Blank, Characters (grid floor, neutral light, a character), Buildings, Environment (ground, sky, fog set) or Assembly (empty, with the project's components panel open). They are only starting contents.
- **Risks, stated plainly:** (1) linked instances need care for performance (many instances of one component should share geometry: instancing is part of Phase 16's performance work); (2) editing a component while others use it needs the multiplayer rules (who may edit the source) and a "this component changed" notice in scenes that use it; (3) exporting a project to GLB means choosing: one file per scene, or one file for a chosen scene with its instances expanded (both will be offered); (4) the file format changes (version 2), so old files must keep opening: this is tested like the first version change.
- **Not decided yet:** whether instances of the same component should share one loaded geometry on screen from the start (yes, as an optimisation, not a rule); how overrides are stored (a small list of changed properties on the instance); naming of the file type once it holds a whole project (`.sceneroom` stays).

## Modelling gaps added to the plan (2026-11-16)

Compared with how Maya and Blender build characters and complex objects (box modelling, subdivision surfaces, sculpting, retopology, booleans, modifier stacks, node-based generators, curves, scanning), five gaps were added to `PLAN.md`: **subdivision smoothing and Solidify** (Phase 11, step 4), **boolean cleanup** and **recipes** (a simple node system for generators, Phase 12), **retopology helpers** (Phase 13, step 9) and **texture baking and painting** (Phase 13, step 10).

- **Beginner-first rule (owner's request):** these tools must be easy to understand and not cluttered like Maya and Blender. The rule is written in `PLAN.md` (Phase 16): at most three controls at first, plain words with the professional term in brackets, an "Advanced" fold for the rest, a before/after preview or live count, a reset on every value, one hint line, and a tool appears only in the mode where it makes sense. This adds to the 10-point checklist above.
- **Recipes use the same idea as the modifier stack:** a short list of steps first (easy), the same steps as connected boxes later (for branching). No second engine: recipes reuse modifiers and scatter, and are saved as validated data.
- **Order stays:** these come after the topology layer (subdivision, retopology and baking need adjacency or UVs). Nothing here changes Phase 5b.

## 2026-11-16: Phase 5b step 1, a project with several scenes (built)

Not yet tried in a browser; the rules and the store are covered by tests (`project.test.ts`, `projectStore.test.ts`, the repository tests with `fake-indexeddb`). Diagram: `docs/diagrams/editor/projects-and-scenes.svg`.

- **The open scene stays in the scene store; the others are parked.** The scene store (and the 40 or so actions, tools, panels, edit mode and undo that use it) did not change shape. A new `projectStore` holds the list of scenes and, for every scene that is not open, its contents, selection and undo history ("parked"). Switching swaps them with one action (`restoreScene`). Alternatives weighed: a store per scene (every component would have to know which store), or a `scenes` map inside the scene store (every action would need a scene id). Parking touches no existing code, so nothing already working can break.
- **Pure rules in `packages/shared/src/project.ts`:** the `Project` shape (Zod), add, rename, delete (never the last; a neighbour opens), move, unique names ("Town (2)"), limits, and the templates. The store only applies them.
- **Undo is per scene** (each scene has its own history, kept while it is parked, empty after a reload as before). Project-level changes (new, rename, delete, move) are not undoable for now; deleting asks first. A project history comes with the project file work.
- **Saving:** the autosave now writes the whole project as ONE record (`project`) in the browser storage, so scenes can never be out of step with each other. A scene saved before this change (`current`) is read once and becomes a project with one scene; the old record is left in place (never written again) so going back to an older build still finds it. Damaged data is copied to the backup record as before. The model and mesh files were already shared (stored once by fingerprint), so a file used in five scenes is stored once.
- **Switching scenes** ends a drag in progress and leaves edit mode (that mode belongs to an object of the scene being left). **Copy and paste work between scenes**, because the clipboard keeps the objects and the records of their files. A **cut** waiting in the clipboard becomes a copy when the scene changes (cut means "move", which cannot happen between scenes; the original stays in its scene and can be deleted).
- **Templates** are only starting contents: Blank; Characters (a floor and a person); Buildings (a big floor and a block, sky); Environment (a very large green floor, sky, fog); Assembly (floor and sky). Values in `TUNING.md`.
- **Interface:** the project name and one tab per scene in the top bar. Click opens, double-click renames, right-click or the `...` button on the open tab gives Rename, Duplicate, Move left, Move right, Delete scene; the `+` button gives the templates, each with a one-line description. Menus are drawn with `position: fixed` so the scrolling tab strip cannot clip them. A refused action (empty or used name, too many scenes) is explained in the bar over the 3D view.
- **Not done yet (on purpose):** saving as a file, opening a file and GLB export still work on the OPEN scene only (step 2 makes the file a whole project); the project name cannot be renamed; no keyboard shortcut to switch scenes; tabs cannot be dragged to reorder (use Move left / right); no scene thumbnails (step 4).
- **Risk, stated plainly:** each parked scene's undo history keeps its older versions in memory, as the open scene's already did, so a project with many large scenes uses more memory than one scene; mesh data is shared by fingerprint, so the heavy parts are not copied.

## 2026-11-16: Phase 5b step 2, the file is a project (built)

Not yet tried in a browser; the format is covered by tests in `sceneFile.test.ts` (packing, every refusal, several scenes, a file used by two scenes stored once, version 1 files) and `sceneFileActions.test.ts` (saving and opening in a browser-like store). Format details: `docs/editor/SCENE-FILE-FORMAT.md`.

- **One format, version 2, always a project.** The header holds `project` (name, open scene, every scene) instead of `scene`. A file with ONE scene is just a project with one scene, so "Save this scene as a file" needs no second format and a scene file and a project file open the same way. Version 1 files (one scene) still open, as a project with one scene; this is tested with a hand-built version 1 file.
- **Files are shared, so the file is small:** a model or mesh used by five scenes is in the file once (the list of files is by fingerprint, collected over all scenes). Opening checks each file against its fingerprint and against what the scenes say it is, as before. A mesh no object uses is left out of every scene.
- **Open and "Add scenes" are different on purpose.** Open REPLACES the project (it asks if anything is in it, in any scene, and clears every undo history). "Add scenes from a file" (the `+` menu) ADDS the file's scenes next to the existing ones and replaces nothing, so it asks nothing; the scenes get new ids (they cannot clash) and unique names, and it is refused up front, before any file is stored, if the project would pass 50 scenes. Together they are how a scene made in one project reaches another, until the project library and components (step 3) exist.
- **Save is the whole project (Ctrl or Cmd + S).** "Save this scene as a file" is in the scene tab's menu; file names come from the project or scene name and the date (`my-game-2026-11-16.sceneroom`), made safe by `fileSafeName` (letters, digits, dashes).
- **GLB export:** the Export button still exports the OPEN scene; the scene tab's menu has "Export this scene (GLB)" and "Export every scene (GLB)" (one file per scene; a scene that is empty is skipped and named; two scenes whose names make the same file name are numbered). Several downloads at once: the browser may ask once to allow them. One GLB holding every scene was not done: GLB has no scenes-as-tabs, and merging scenes into one file is what the assembly scene with components (step 3) is for.
- **Not done:** the project name still cannot be renamed (it is always "Untitled project", so file names start with that); no project-level undo; a project is still one record in this browser (no list of projects until the backend).

## 2026-11-16: Project-wide assets and prefabs (Phase 5b step 3, first version)

Prompted by the owner: the Assets tab showed 0 in scene 2 while scene 1 had 2 models; imported assets must belong to the whole project; and objects a user builds should become prefabs, usable in other scenes and listed in the Assets tab. Not yet tried in a browser; covered by tests (`prefab.test.ts`, `libraryActions.test.ts`, the file tests).

- **Imported models are project-wide, without moving data.** Each scene still keeps a record of the files IT uses (`scene.assets`), because the clipboard, the file, export and thumbnails already work from it. The Assets tab shows the UNION of every scene's records (`collectProjectModels`; the open scene's wins) and counts use over all scenes (`projectAssetUsage`). Placing a model that the open scene has not used yet adds its record to the scene in the same undo step (`placeModel`). The model's bytes were already shared by fingerprint. Alternative weighed: one project-level list of records that scenes refer to (cleaner on paper, but it would have changed the file, undo, paste and export all at once). **Known limit:** renaming, noting and deleting a model change every scene, but only the open scene gets an undo step for it (the others are changed directly), so Undo can bring back the old name in the open scene only.
- **Prefabs are what the plan called components.** A prefab is stored once in the project (`project.prefabs`, part of the file): an object and everything inside it. Placed copies are **instances** (`node.prefab = { id }` on the top object). The inside of an instance is made of ordinary objects (so rendering, selecting, export, bounds and saving needed no new code), locked, with the link only on the top object. Clicking the inside selects the instance (clicks bubble to the nearest object that can be clicked).
- **Editing a prefab: open it (replaces the first design, which had a "master" object and an Update button).** Double-click the prefab's card in the Assets tab, or press Edit prefab (card or Inspector): the prefab opens as a scene of its own, a tab marked with ◆ (`ProjectScene.prefabId`). Its contents are exactly the prefab; edit it with every normal tool. A moment after each change (300 ms) the prefab is read back from the scene and every copy in every scene is rebuilt, so copies follow live; leaving the tab applies the last change at once, and "Done editing prefab" (tab menu) applies it and closes the tab. A rebuilt copy keeps its id, parent, name, place, turn, size, visibility, lock and order. Why this replaced the master: there is one place where a prefab is changed (the prefab itself), nothing in a scene that can be deleted and strand the prefab, and the copies are always consistent. The editing scene is saved with the project, and applied once after a load, so a change that was not applied before the page closed is not lost. Rules: the top object is the prefab (found by its id); other top-level objects in that scene are NOT part of it (a message says so, once per count); if the top object is deleted, the prefab is left unchanged and the message explains; a copy of a prefab inside a prefab is refused (no cycles). Known limit: undoing in an ordinary scene after a prefab changed can bring back an older look for its copies until the prefab changes again.
- **What the Inspector shows:** a plain object offers Make prefab (the object becomes the first copy, in place, as one undo step); a copy shows only Transform and the Prefab section (Edit prefab, Unlink), since its inside is managed. A duplicate or paste of a copy is still a copy.
- **Deleting:** a prefab can be deleted; its copies become ordinary, editable objects in every scene, and its editing tab closes. A model used inside a prefab cannot be deleted until the prefab is (refused with the prefab's name).
- **Files:** prefabs travel in the project file (`.sceneroom`, still version 2; a project without them loads with none). Files only a prefab uses are packed and checked like any other. "Save this scene as a file" brings the prefabs its objects are linked to; "Add scenes from a file" brings the file's prefabs and keeps the project's own copy when the id is already there.
- **Limits:** a prefab cannot contain another prefab yet (refused with a message, so there are no cycles); 200 prefabs per project; 5000 objects per prefab. Both are in `TUNING.md`.
- **Not done, on purpose:** thumbnails for prefabs (an icon shows), a see-through preview while dragging a prefab (models have one), overrides beyond the transform, search and tags, nested prefabs, and moving "My plants" and saved characters into this library.

## 2026-11-16: Topology layer, edge and face selection, edge loops (Phase 13, steps 3 and 4)

Built on `feature/edge-loops`. Not yet tried in a browser; the logic is covered by tests on hand-made boxes, planes, tubes and fan caps (`topology.test.ts`) and on the editor's own cube, plane, cylinder and sphere (`topologyPrimitives.test.ts`).

- **Derived, never stored.** The mesh stays a plain list of points and triangles (storage, undo, saving, GLB export and every existing tool are unchanged). `buildTopology` works the structure out when it is needed (on a click, about 10 ms for 20 000 triangles); nothing is cached, so it is always right after any edit or while a drag is under way.
- **Vertices, faces, edges.** A vertex is a spot (all the points on it; a cube corner has three). A face is a QUAD, found in two passes. **Pass 1, by the list:** two triangles that are next to each other in the mesh's list and share an edge are a square (this is how every shape, extrusion and tube is built: two triangles in a row per square); they stay a quad however the points are pulled about, unless the fold between them is over 80 degrees. This was added after the first version (shape only: flat within 30 degrees, shared edge the longest side, convex) lost every quad as soon as the owner moved a few points on a cube, so loops and rings stopped working on any mesh that had been edited. **Pass 2, by shape,** for the triangles left over (a mesh whose triangles are in another order): flat within 30 degrees, the shared edge is the longest side of both (the diagonal, not a side of the square), and convex. Anything left is a triangle. Edges are the sides of the faces; the diagonal of a quad is not an edge.
- **Loop and ring, defined properly.** A **loop** runs straight on at every vertex where four quads meet (to the edge that shares no face with the one it came by), follows the border of an open surface, and stops at a triangle, a pole (a vertex with more or fewer than four edges) or a seam. A **ring** goes across quads, edge to opposite edge. (The first version of the plan text described the ring as the loop; `ADVANCED-EDITING.md` is corrected.) A loop cut (next step) goes across a ring.
- **Edges and faces are selected through points.** The selection is still a list of points: selecting an edge selects the two vertices' points; a face, its corners; a loop, every point on it. So move, turn, scale, delete and extrude work unchanged, and nothing about undo or the handle needed to change. An "edge is selected" when both its ends are, and is drawn in the selection colour (also in point mode). Alternative weighed: a separate selection list per mode (cleaner for mixed selections, but every tool would need three code paths).
- **Interaction.** Points / Edges / Faces in the edit bar and on keys 1, 2, 3 (outside edit mode 1 to 5 still add shapes). Edge mode: click the nearest edge (12 px), Alt + click its loop, Shift adds or removes; the bar's Loop and Ring buttons grow the selected edges to their loops or rings (a ring has no click shortcut yet because Ctrl is the box). Face mode: click a face (a quad is one face); Alt + click still selects the whole flat area. In edge and face mode only the selected points have dots, so the wire is not buried in dots.
- **Loop and Ring work from ONE edge and replace the selection.** The first version grew every selected edge to its loop or ring; pressing Loop and then Ring selected the whole cube (the ring of each edge of a loop is the whole surface). Now the edit store remembers the edge that was clicked last (`anchorEdge`, the first point at each end) and the buttons select the loop or ring of that edge, replacing the selection, so Loop then Ring show the two sets for the same edge. If the anchor is no longer selected (the selection was changed another way) a single selected edge is used; with none, or with several and no anchor, a message says what to do. Alt + click sets the anchor too.
- **Telling the person why a loop did not grow.** If Loop or Ring would add nothing (the edge is next to triangles, or at a corner where three edges meet), a message says so and what to try. Loop and Ring are always enabled (a disabled button cannot say why); pressing one switches to edge mode and, with no edge selected, says to click an edge first.
- **The edit bar** was rebuilt after the first browser check: it had been squeezed to half the width of the view (text wrapped and buttons were cut off). It now has a header (what is edited, how many points are selected, Done), a row with three labelled groups (Select: Points / Edges / Faces with their number keys; Grow: Loop, Ring; Change: Extrude, Delete) and a line of plain-words help for the mode that is on.
- **Known limits, stated plainly:** a fan-shaped cap (a cylinder's end) is joined into kites, so its middle can look like a four-spoke point on a small cylinder (4 kites) and a pole on a bigger one; loops stop at poles and say nothing yet (showing where and why a loop stopped is still to do); an irregular mesh (a sculpt, a scan) has few quads, so loops there are short. A mesh with several triangles on one edge (non-manifold) is not joined.
- **What this prepares:** loop cut (a ring gives where to cut), bevel, inset, bridge, mirror editing and subdivision all need exactly this adjacency.

## 2026-11-16: Four-view peek (hold Space), design only

Asked for by the owner. Recorded in `PLAN.md` (Phase 16, "Friendly"); not built. The owner's description: with an object selected, hold Space to see four views at once; three are pinned views of the object's sides, one is the normal 3D view that moves with the mouse; letting go of Space opens the chosen view big; pinned views stay pinned (only the normal view moves).

- **Why it is in the plan, not built now:** it is a change to how the whole 3D view is drawn (several cameras in one canvas), independent of the edit tools that are half-finished (loop cut, edge extrude), and it is worth doing carefully rather than squeezed in. It also needs decisions from the owner (below). Order: loop cut, then the rest of the modelling tools, then this.
- **What it needs technically:** one canvas drawn four times with different cameras and screen rectangles (three.js `scissor` and `viewport`; react-three-fiber's `View` helper from drei is one way); three orthographic cameras (front, right, top: flat, no perspective, so sizes can be compared); the object framed in each; a key-hold overlay (Space is not used by any shortcut yet); picking and the gizmo must use the camera of the view the pointer is in; cost: the scene is drawn four times, so it must stay light (hidden edit overlays, no shadows in the small views).
- **Decided by the owner (2026-11-16):**
  1. **Sides:** Top, Front and Right are the three pinned views shown at first. Left, Back and Bottom (and Perspective) can be chosen from a **drop-down in the top-left corner of every view**, so any tile can show any side.
  2. **Flat (orthographic)** for every side view, so lengths can be compared. Only the normal view has perspective.
  3. **In the big view a pinned side stays pinned:** it cannot be turned and cannot be panned, but it can **zoom**. (It is still possible to select and edit in it. Nothing moves it sideways, so what you see stays centred on the object.)
  4. **The view under the pointer when Space is released** is the one that opens big.
  5. **Getting back (suggested, to be confirmed):** the same drop-down, in the top-left corner of the big view, always lists Perspective (the normal view) first, so one click returns, and it is visible so nobody has to know a shortcut. For people who do know it: hold Space again and release over the Perspective tile. A plain tap of Space does nothing (a tap is easy to do by accident while typing). No other key is taken.
- **Still to settle when it is built:** whether the drop-down also changes the little tiles while Space is held (yes: so Left can replace Right), whether each tile remembers its choice for next time (suggested: yes, per project, not per object), and what the Escape key does in the big view (suggested: nothing special, it keeps its normal job).
- **Technical notes for later:** the three side views are orthographic cameras looking along an axis; they frame the selected object's box with a margin (the same `framingDistance` idea, for a flat camera); zoom changes the camera's size, not its place; pan is switched off by not mapping a mouse button to it. The drop-down is the same component in every view.
- **Easy by default:** it is invisible until Space is held, so it adds nothing to the screen for a beginner, and is a shortcut a professional already knows.

## 2026-11-16: Flying the camera (hold right-click and press W A S D)

Asked for by the owner ("move around the scene using WASD", and swap Move to Q). The owner agreed to the alternative below. Not yet tried in a browser; the movement maths is covered by tests (`fly.test.ts`), the flags by `viewStore.test.ts`; the feel of it needs a hand check.

- **Why not plain WASD and Q for Move.** W, E and R are Move, Rotate and Scale in Unity, Maya and Blender; A is "select all" in edit mode; the other shortcuts (F, X, 1 2 3, Alt + Z) would all need re-checking. Taking W away from Move would clash with every other 3D program the owner or a professional uses.
- **What was built: the Unity and Unreal scene view way.** While the right mouse button is held in the 3D view: **W / S** fly forward and back (along where the camera looks, also up and down), **A / D** slide left and right (level with the ground), **E / Q** go up and down the world, **Ctrl or Cmd** is faster. Speed grows with the distance to what is being looked at (2 to 60 units a second), so flying is slow close up and quick when zoomed out; a stalled frame cannot throw the camera (a step is at most 0.1 s). The keys do nothing else while the button is held (the controller takes them first, and the shortcut handler also ignores them).
- **Turning while flying.** Dragging with the right button still turns the view. Plain right-drag is the usual ORBIT round the object (unchanged). Once a fly key is pressed during the hold, the camera turns ON THE SPOT instead (the point it turns round moves to 5 cm in front of it), as in a game, and letting go puts the orbit point back in front of the camera at the distance it had, so orbiting round an object works again. The camera and the orbit point always move together while flying.
- **Shift is not the fast key** because Shift in the middle of a camera drag already swaps rotate and pan (`CameraModifierSwitch`); Ctrl or Cmd is free in a right-drag.
- **Letting go of the button after flying does not open the right-click menu** (a flag in `viewStore` says a fly key was used during this hold).
- **Known limits:** a trackpad without a right button needs two-finger-click-and-hold; on a laptop the fast key is Cmd on a Mac; the planned four-view peek will have to leave this alone in its pinned flat views.

## 2026-11-16: X-ray in edit mode

Asked for after trying edit mode: hide the lines of faces the camera cannot see, with a toggle for the old see-through look. Not yet tried in a browser; the visibility test is covered by `visibility.test.ts`.

- **X-ray.** The edit overlay (lines and dots) used to be drawn on top of everything, so the far side of a cube showed through. Now it is hidden by the solid by default; an **X-ray** button in the edit bar (and Alt + Z) shows the old see-through look. Hidden lines and points also cannot be CLICKED or BOXED any more unless X-ray is on: a click tries the nearest points (or edges, by their middle) in order and takes the first the camera can see (a ray from the camera to the spot is not blocked by a face in front). A box tests the points inside it, up to 4000 of them (a bigger box takes everything, as with X-ray). Lines lying exactly on the surface would fight with it in the depth buffer, so while X-ray is off the mesh is pushed back a little (`polygonOffset`), and put back when X-ray is turned on or edit mode ends. Faces mode already took the first face under the pointer, so it was already right.
- **Limits:** the visibility test uses the camera's own position, which is right for the perspective view; the flat views of the planned four-view peek will need the test along their direction instead.

## 2026-11-16: Extrude settings in edit mode

Asked for after trying edit mode: "like Maya, more options after extruding". Not yet tried in a browser. Covered by tests (`extrude.test.ts`, `editOperations.test.ts`).

- **Extrude settings panel.** After Extrude, a panel under the edit bar shows **Distance**, **Divisions** (1 to 12 bands along the length), **Scale** (5% to 400%: smaller makes a tapering stalk, bigger a flare) and **Twist** (-360 to 360 degrees), each with a slider, a number box and a reset button. They apply while you change them. The panel stays until anything else is done (the undo history grows), then the extrusion is final.
- **How a change is applied (smooth).** While a slider is dragged the extrusion is only SHOWN: it is made again from the mesh as it was before it (kept in the edit store with the points that were extruded) and the new geometry is put on the object on the screen; nothing is stored, the scene and the undo history are not touched, and only the edit overlay is rebuilt. When the slider is let go (mouse, finger, arrow key, or leaving it), or a number is typed or reset, the result is stored ONCE as a new mesh version in place of the extrusion made before: `replaceNodeMesh(..., amend)` swaps the mesh without a new undo step, so it is still ONE undo step. The first version did the whole thing on every tick (take the undo step back, hash and store a new mesh, rebuild the scene twice), which made the whole scene flicker while dragging. Scale and twist happen round the middle of the faces, across the direction they face, and grow step by step along the divisions, so walls taper and twist evenly. Walls keep their own points (sharp bands) and face outwards at every setting (tested).
- **Why this answers "extrude a cylinder out of the face".** Modellers build columns, legs, horns and branches by extruding, scaling the new end smaller, and extruding again. Scale 50% then Extrude again on the new end does exactly that; the panel says so. A truly ROUND column needs a round face to start from, which needs Inset and Bevel (step 6 of the plan); until then, use a Cylinder shape for round parts.
- **Not done:** extruding edges and points, extruding faces individually (each its own way), and a negative distance (pushing in): the walls would be inside out; Inset is the tool for it.

## 2026-11-16: Loop cut (Phase 13, step 5)

Built on `feature/edge-loops`; not yet tried in a browser. The geometry is covered by tests (`loopCut.test.ts`: planes, boxes, refusals, winding, sharp edges) and the flow on a real cube by `editOperations.test.ts`.

- **What it does.** Point at an edge: the RING through it (the parallel edges across a strip of squares, see `edgeRing`) is split, and a new loop runs through the cut. Every square of the strip becomes `cuts + 1` squares. Several cuts are evenly spaced; slide moves them together towards one end (never onto the edge: limited to 90 percent of a gap).
- **Points are shared where the mesh shared them.** A new point is made per (end point, end point, cut) of the crossed edge, so two squares that already shared the edge's points share the new point (a smooth surface stays smooth), and a cube's sharp edge, where each side has its own points, gets separate points on the same spot (they are welded for selecting and moving). The winding of the new triangles is taken from the square being replaced, so a closed shape stays closed and faces outwards (tested on a cut cube: every triangle faces away from the middle).
- **Where it refuses, and says why:** an edge with no strip of squares across it (next to a triangle, or a lone triangle); a strip that ends at a triangle (a cut would leave a gap: a triangle with a side that has an extra point); a twisted (Mobius) strip. It works on a plain cube, so the Segments slider is no longer needed to get edge loops.
- **Interaction.** The Loop cut button (key C; Esc cancels first, then leaves edit mode) turns the tool on; hovering picks the nearest edge the camera can see (the same picking as edge mode, shared in `pickEdge.ts`) and draws the cut in green (a line across each square of the strip, `loopCutPreview`); a click cuts and turns the tool off. The panel (Cuts, Slide, each with a reset) then changes the cut: while a slider is dragged only the geometry on screen is replaced; when it is let go the result is stored once in place of the cut (`replaceNodeMesh` with `amend`), the same machinery as the Extrude settings. The panel ends when anything else is done.
- **Why not Ctrl + R** (Blender's key): browsers reload the page on it, and not every browser lets a page stop that. C (cut) is free in edit mode.
- **Limits:** no dragging in the view to slide (the panel's Slide does it); a cut through a mesh with few squares (a sphere's poles, a fan cap) is refused where it meets triangles; the cut is found again from the mesh as it was before, by the two end points of the edge, so it keeps working while the settings change.

## 2026-11-16: Inset, and extruding inwards

Next item of the modelling tools (Phase 13, step 6), asked for after "how do I make a round column out of a face": shrink a face first, then pull the smaller one out. Built on `feature/edge-loops`; not yet tried in a browser. Covered by `extrude.test.ts` (orientation of every new triangle) and `editOperations.test.ts`.

- **Inset is the extrude operation with different starting values, not a second tool.** Inset = a distance of 0 and a scale of 75 percent: a smaller copy of the faces in the same place, joined to the old edge by a flat ring. The wall triangles come out facing the same way as the face by the same vector maths that makes the walls of an extrusion face outwards, so no special case was needed (tested: every triangle of the ring faces the way the face does). The Inset button (key I) starts a session whose panel says Depth (instead of Distance) and Face size (instead of Scale); every reset button goes back to the values the operation STARTED with (an inset's 0 and 75 percent, not the extrude defaults). The undo step is labelled Inset or Extrude.
- **A negative distance pushes the faces in** (a recess, a pocket). The same maths gives walls that face the middle of the recess and a floor that faces out (tested). Distance can now be negative in the panel (the slider runs from minus to plus).
- **Refused when nothing would change:** a distance of 0 with scale 100 percent and no twist would make walls with no size; the message says to give it a depth or a smaller or bigger scale. (An older test that expected a zero distance to work was changed to say so.)
- **Proportional, not constant-width.** Inset scales the faces round their middle (as Scale does for an extrusion), so a long thin face gets a thicker border on its long sides than a constant-width inset would. A constant-width inset needs the topology layer's face-by-face geometry (planned with bevel).
- **Not done:** insetting each face on its own, constant-width inset, and an Inset that works on edges (bevel, next).

## 2026-11-16: Smooth (subdivision) modifier

Chosen before bevel: a proper bevel needs the handling of corners where several bevelled edges meet, uneven angles and rounded profiles (a large piece of work), while smoothing gives curved surfaces immediately and, together with Loop cut, is how professionals round off a box (extra loops close to an edge keep it tight). Bevel stays in the plan (Phase 13, step 6). Not yet tried in a browser; covered by `subdivide.test.ts` (exact Catmull-Clark positions, counts, closed and outward-facing result) and `shapeGeometry.test.ts` on the editor's own shapes.

- **A modifier, so it is non-destructive.** `Smooth` is a modifier like Bend (type `subdivide`, one setting `levels` 1 to 3, no axis). It sits in the stack in order (Bend then Smooth smooths the bent shape), can be switched off, and Make mesh bakes it into an editable mesh. Because it changes the number of points it works on the whole mesh (as Mirror and Array already do), with the same limit of 400 000 points: a level that would pass it is skipped.
- **Catmull-Clark on the topology layer.** Points on the same spot are one vertex (so a cube has no cracks after smoothing), every face (quad or triangle) gets a middle point, every edge a point (the average of its ends and its two faces), and each old vertex moves to (F + 2R + (n - 3) P) / n; a vertex on the border of a surface uses the cubic rule (a + 6P + b) / 8; where a surface is not a simple sheet (an edge with three faces) the point stays. Every face of the result is a quad (two triangles in a row), wound the way the original face was (tested: a smoothed cube faces outwards everywhere and every edge has two faces). A cube's corner lands exactly 5/18 of the way out (tested). Each level makes about four times the faces.
- **Sharp edges become soft.** The result is welded and smooth-shaded, so a cube becomes a rounded blob. To keep an edge tight, add Loop cuts close to it first (the classic supporting loop). Edge creases (a number per edge) are not done.
- **Not done:** Solidify, edge creases, and a faster path for very big meshes (the topology is rebuilt at every level).

## 2026-11-16: Edge creases

Asked for after "how do I keep a corner crisp when smoothing": the loop-cut routine (about six cuts for a box) works but is slow; a crease marks an edge as sharp in one step. Built on `feature/edge-loops`; not yet tried in a browser. Covered by `creases.test.ts` (exact positions, sharp and semi-sharp), `meshData.test.ts` (the format), `loopCut.test.ts`, `extrude.test.ts`, `meshEdit.test.ts` and `editOperations.test.ts` (the flow on a real cube).

- **What a crease is.** A pair of points (the two ends of an edge) and a value from 0 (none) to 1 (fully sharp). Points on the same spot count as one, so a crease may name any point at each end; it is found again through the topology layer (`edgeSharpness`). It lives in the mesh data, not the scene: a crease change is a NEW stored mesh version, so Undo is cheap and one step, like every other edit. Mesh format: version 2 adds `C` creases (all first points, all second points, one byte each for the value) and is written ONLY for a mesh that has some, so a mesh without creases keeps its version 1 bytes and its fingerprint (tested); both versions are read, and a damaged crease list (a point that is not there, a header that lies about its size) is refused. See `SCENE-FILE-FORMAT.md`.
- **How Smooth uses it (the Pixar semi-sharp rules).** A fully sharp crease (1) stays sharp through every level (3); lower values stay sharp for part of the levels and then soften (value 0.5 is sharp for one level and a half). A creased edge's new point stays at its middle; a vertex with two creased edges slides along the crease line (cubic rule (a + 6P + b) / 8, tested: a cube corner with two creased edges lands at (0.375, 0.5, 0.375)); three or more make a corner that stays where it is (a cube with every edge creased stays a cube, tested for 1, 2 and 3 levels). In between values blend between the sharp and soft rules. Each level hands the crease on to the two half-edges, one level less sharp.
- **Carried through the other operations.** Moving points keeps them; Extrude keeps them (the old points keep their numbers); Delete renumbers them with the points (a crease on a deleted point goes); a Loop cut that crosses a creased edge gives both pieces the crease; Mirror and Array copy them with the copied points; Bend, Twist and the other point-moving modifiers pass them on. Make mesh (baking modifiers) drops them, correctly: Smooth has already used them.
- **Interface.** Crease group in the edit bar: Sharp (Shift + C), Soft (50 percent) and Clear, working on the selected edges (an edge is selected when both its ends are: click one, Alt-click a loop, or select a face for all its sides; with everything selected every edge is creased). Creased edges are drawn in pink over the wire (strong for sharp, paler for soft). Doing the same thing again changes nothing and adds no undo step. With no edge selected a message says what to do.
- **Not done:** a crease slider (only 100 and 50 percent), creases on the plain shapes before they are meshes, a crease for a loop of the Smooth modifier on an imported model, and showing how sharp each crease is beyond two shades.

## 2026-11-17: Four-view peek, built

The design from 2026-11-16 (above) was built on `feature/four-view`; not yet tried in a browser. The pure part (`views.ts`) is tested exactly (tiles, framing, tap or hold); the drawing is tested with a stand-in renderer that writes down every call (`peekRender.test.ts`); the Space key with fake timers (`peekKeys.test.ts`).

- **One canvas, four drawings.** While Space is held `PeekRenderer` is mounted; a frame callback with a priority above 0 makes React Three Fiber stop drawing the normal view, so it draws instead: it clears the canvas to a backdrop, then for each tile sets the renderer's viewport and scissor to the tile's rectangle (counted from the bottom, as WebGL does) and renders the same scene with that tile's camera. Unmounting it hands the drawing back. The three side tiles use ONE reused orthographic camera framed on the selection (`sideFrame`: the box of the selected objects, or the whole scene if nothing is selected, with a 25 percent margin, so only the size matters, not the distance); the perspective tile borrows the normal camera and changes its shape for the moment it takes to draw. The scene is drawn four times, so a very heavy scene costs four times as much while the peek is up (it only lasts while Space is held).
- **Things behind the object are cut away too** (second browser check): the far plane stands just behind the selection (its depth plus the same 2 percent), so the flat views show only a slab as thick as the object. The ground and the grid behind it go as well when the object sits on them. Only the flat views are cut; the perspective tile and the normal view are not.
- **Things between the camera and the object are cut away** (found in the first browser check: other objects stood in front of the selection and hid it in the flat views). The flat camera's near plane is moved to just in front of the selected object (the box's depth along the view direction, plus 2 percent of its size so its own front is never cut), so everything nearer to the camera than the object is not drawn; objects beside or behind it stay. It applies to the tiles and to a big side view (both use `sideFrame`). With nothing selected the whole scene is framed, so nothing is cut. An object that straddles the front of the selection is cut through, like a section.
- **The HTML over it.** `PeekOverlay` draws the frames and one drop-down per tile (top left of the tile) and tells the store which tile the pointer is over; it covers the view, so clicks do not reach the scene while the four views are up. The pointer's last place is remembered, so the tile under it is known the moment the views appear.
- **Space.** Taken only when something is selected, never from a text box, number box or drop-down, and not with Ctrl, Cmd or Alt; the page's own use of Space (scrolling, pressing a focused button) is cancelled. A press shorter than 150 ms is a tap and does nothing (nothing appears); holding shows the views after 150 ms; letting go opens the tile under the pointer (what that tile shows NOW, so a changed drop-down counts); over no tile nothing changes; Escape while holding, or losing the window, cancels.
- **The big view.** A side view replaces the editor's camera by a flat camera (in pixels, with the zoom set so the framed selection fills the view), sized by us (`manual`) and again when the view is resized; the orbit controls get `enableRotate` and `enablePan` off (zoom stays) and turn round the point the view looks at. Going back to Perspective puts the original camera back exactly as it was (it is kept in a small registry). Selecting, the gizmo and edit mode keep working in a flat view because the editor's camera is the flat one. The fly camera and the zoom-to-object glide only act on the normal camera.
- **The way back.** A drop-down in the top-left of the big view (shown only for a side view, Perspective first) and the same Space gesture: hold and let go over the Perspective tile. A note beside it says "Pinned: zoom only".
- **The drop-downs are made of plain buttons, not the browser's <select>** (found in the first browser check). The four views are used while Space is HELD, and a real <select> reads the repeating Space key as "choose the highlighted item and close", so it kept closing and picking whatever was under the pointer. The buttons ignore Space (the editor takes the key and cancels its default action), open a small list on click, close on a choice, an outside click or Escape, and look the same in the tiles and in the big view.
- **Not done:** the tile choices are not remembered between sessions (they live in the view store, not the project), the flat views draw the selection's gizmo and the grid like any scene object, and a selection that changes while a side view is big does not reframe it (pick the view again to reframe).

## Bevel (edit mode, B)

- **Pure function over the topology layer** (`packages/shared/src/bevel.ts`): `bevelEdges(mesh, topology, edges, width, segments)`. Each corner of a bevelled edge is cut back along the faces; a strip joins the two cut lines (a quadratic curve with its control at the old corner, so more segments give a round profile); where bevelled edges meet, the gap is filled (a triangle, or a fan for rounded corners).
- **Refused honestly:** edges on the border of a surface (they need a face on each side) and corners on a border. The message says why.
- **Width is limited** to 45 percent of the shortest edge at the touched corners, so two ends can never cross. The first width is a quarter of that limit.
- **Same live panel as loop cut:** preview while dragging, one amended commit on release, one undo step. The new strip is selected so it can be scaled or moved.
- **Not done:** bevelling single points, a profile shape control, and bevels that stop part-way across a quad strip.

## Edge extrude and the live depth slice of the big side view

- **Edge extrude** (`packages/shared/src/edgeExtrude.ts`): the same Extrude button (Shift + E); when only edges are selected (no whole face) it extrudes the edges. A border edge grows the surface outwards in its own plane (extend a plane, lengthen a rim); an edge between two faces grows a fin along the average of the faces. Edges that share a corner share the new corner point, so a chain stays joined. It reuses the extrude session and panel (distance and divisions; scale and twist are hidden because they have no meaning for an edge).
- **Big side view keeps up** (found in a browser check): the near and far planes were set once when the view opened, so after rotating the object it could be cut away. They now follow the selection (`updateSlab`), and a different selection frames the view again.

## Thicken (Solidify) modifier

- **A modifier, not an edit-mode tool**: non-destructive like Smooth, so the thickness can be changed later, reordered, switched off, and baked by Make mesh. Shown as "Thicken" (plain word); the code calls it `solidify` (the pro term, also in the tooltip).
- **Thickness is a share of the shape's size** (-0.5 to 0.5), like Noise, so it works the same on a small or large object. Positive grows against the way the surface faces, negative the other way; each has a reset button.
- **Even thickness:** the push at a corner is longer (1 / cos of the angle, at most twice) so a hollowed cube has walls of equal thickness. Normals are weighted by the angle each face fills at the point, so cutting a square one way or the other does not change the result. Points on the same spot are one (a cube does not come apart).
- **Open edges are joined by a wall**; a closed shape gets a hollow inside (no walls needed).
- **Not done:** offset (grow both ways from the surface), a separate rim material, and thickness varying by vertex group.

## Project overview (Phase 5b step 4, first part)

- **One dialog, opened from the project name** (it was plain text, so a project could never be renamed). It shows the name (with a reset button to "Untitled project"), every scene with what it holds, the library counts and the unused-model clean-up. Numbers are computed by pure functions in `packages/shared/src/projectOverview.ts` (`summariseScene`, `unusedModels`), and the open scene is read from the editor so they are current.
- **Clean-up removes records only.** An unused model is taken out of the Assets tab and the project; the bytes stay in the browser's storage because the storage interface has no delete yet (and a saved `.sceneroom` file only contains used models anyway).
- **Not done:** thumbnails, "last edit" (scenes do not store a time yet), units, default environment for new scenes, cross-scene search.

## Project home screen (planned 2026-11-17)

- **A screen before the editor** that lists projects as cards with thumbnails, last edit and scene count, and starts or opens one. Written up as Phase 5c in PLAN.md.
- **Local first, invites later:** many projects in the browser need no server and are built first; invite links, roles and "Shared with you" need accounts and a backend (Phases 6 to 8) and are designed now so the local part is not redone. Until then Share is shown disabled with a reason.
- **One record per project plus an index**, model files shared across projects by fingerprint, a migration that keeps the old record as a backup. Routes `/` (home) and `/p/[projectId]` (editor).
- **Invite links are server-checked tokens** (random, stored as a hash, with a role, an optional expiry and revocation); the browser never decides who may do what.

- **Settled (2026-11-17):** `/` is the home screen; online thumbnails go to object storage with a local cache; projects are private by default; browser autosave stays per project as the offline fallback, the server copy is the truth when online.

## Project home screen: how the local part was built

- **Storage:** the same IndexedDB "scenes" store, no database version change. Keys: `project-index` (the cards: id, name, created, last edit, scene count), `project:<id>` (the whole project) and `thumb:<id>` (a JPEG data URL). Model files stay in the "assets" store by fingerprint, so a model used by two projects is stored once. The old single `project` record is read once, becomes the first card and is left untouched as a backup.
- **The index repairs itself:** `list()` checks it against the records, so a save that stopped between the two writes (record first, index second) loses nothing; an unreadable index is rebuilt from the records; an unreadable project is copied to `unreadable-project:<id>` before anything can overwrite it, and saving is turned off for it.
- **Editor opens by address:** `/p/[projectId]`. `startPersistence(projectId)` loads that project; an unknown id shows "This project was not found" and saves nothing. Leaving the editor (logo button) saves what is waiting and takes the picture first; cleanup also flushes before closing the storage.
- **Thumbnails:** the 3D view is drawn once more and copied to a 480 x 270 JPEG (quality 0.7, "cover" crop), at most every 30 seconds after a save and when leaving. No library.
- **Unique names:** new, copied, renamed and imported projects get a name no other project has ("Untitled project (2)").
- **Open file makes a NEW project** (nothing is replaced, so no question is asked).
- **Share is a disabled menu item** with the reason, until accounts exist.

## Fix-up tools: Merge, Weld, Flip, Fill hole, Bridge

- **Pure functions in `packages/shared/src/meshTools.ts`** that take the mesh and the selected points and return a new mesh and a selection, so they run through the same `run` helper as Delete (one undo step each, selection set after the points are renumbered). A "Fix up" row in the edit panel; no keys assigned yet (the bar was already crowded).
- **Merge** joins the selected points at their middle; faces that collapse are removed; creases follow the merged points. **Weld** joins selected points closer than 0.1 percent of the mesh's biggest side. Welding a cube's separate sides makes them share points, so the surface shades smoothly across the join; the tooltip says so.
- **Flip** turns selected faces (or the whole mesh, with nothing selected) inside out.
- **Fill hole** closes the hole that has a selected border edge with a fan from the middle (one triangle for a three-sided hole). With nothing selected, a mesh with exactly one hole gets it closed. Rings that touch themselves are refused with a reason.
- **Bridge** joins two open rims that have the same number of edges, lined up so the strip is as short as possible and wound the same way as both rims (tested on two stacked tubes). Bridging the two ends of ONE tube lays the strip over its own wall, so it is not a useful case.
- **Dissolve is not built.** Faces are worked out from triangles (the topology layer is derived and never stored), so a dissolved edge would simply reappear as the diagonal of the triangles. It needs a stored polygon mesh; that is a bigger change, to be decided with sculpting.

- **Found in the first browser check of the fix-up tools:** (1) Delete in Faces mode removed every face touching the face's corner points, leaving a ragged hole; it now deletes only the selected faces (`deleteFaces`), so the hole has a clean edge. In Points and Edges mode Delete still removes every face that uses a selected point. (2) Fill hole gave up where two parts of a hole border meet at one point; border rings are now found by the shortest way round (breadth first), so the ring of the selected edge is closed and the other is left alone.

- **Found in browser checks of the pinned side views:** (1) clicking empty space (deselecting) re-framed the view on the whole scene and zoomed far out; now only choosing another object frames it again, and deselecting keeps the view (the depth slice widens to the whole scene). (2) An object turned with the gizmo was cut away (looked see-through) because the near and far planes only followed the scene data, which changes after the drag; while something is selected they are now measured every frame from the objects as drawn, with 5 percent room. (3) The Perspective tile of the four-view peek was drawn with the flat colour of a pinned view; it is now drawn with the real sky (`withRealBackground`).

- **Deselecting keeps the pinned view as it is** (second browser check): measuring the whole scene when nothing is selected opened the depth slice and let the objects in front of the old target back in. Now nothing is measured or re-framed while nothing is selected; the slice of the last selection stays until another object is chosen. Entering a side view with nothing selected still frames the whole scene.

## Selection tools and Divide faces

- **Selection tools** are pure functions on the topology (`packages/shared/src/selectionOps.ts`) that return a new list of points: More (every point joined to a selected one by an edge), Less (drops points that touch an unselected one, and points on the border of the shape), Invert, and Similar (Faces mode: faces within 8 degrees of a selected face's direction; Edges mode: edges within 5 percent of a selected length; Points mode: points with as many edges). An "Adjust" row in the edit panel; keys `]` and `[` for More and Less only (Invert and Similar are buttons; Ctrl + I is not safe in every browser).
- **"Select visible only" is not a new tool:** with X-ray off, only points on faces the camera sees can be picked, so a box drag already skips the far side.
- **Hide and show points:** built (2026-11-20), see "Hide and show" below.
- **Divide faces** (`packages/shared/src/divide.ts`): the answer to "how do I add segments to a mesh". Each selected face (all of them when nothing is selected) is cut into (cuts + 1) squared pieces by bilinear interpolation (squares) or barycentric grids (triangles), without changing the shape. New points on an edge are made once and shared by the faces on it, keyed by the two point numbers, so faces that were joined stay joined (smooth shading is kept) and faces with separate points keep their hard edge. Creases on a divided edge carry to the pieces. Next to an undivided face the surface does not crack (the new points lie on the straight edge) but the neighbour does not use them. Limit 400 000 triangles with a clear message. Same live panel as Bevel (Cuts 1 to 10, reset, one undo step).

- **Divide only opens its panel** (found in the first browser check): pressing Divide used to cut at once with one cut, and the slider then changed it. Now Divide cuts nothing (Cuts starts at 0, no undo step); the slider is the only control. The first move off 0 is stored as one undo step, later moves replace it, and going back to 0 before anything was stored stores nothing. The panel ends when anything else is done.

## Four-view leftovers closed

- **The peek only looks:** while Space is held the selection gizmo is not drawn (it is unmounted while `peekActive`), and the flat tiles are drawn without the ground grid (`withoutGrid`, found by the name `ground-grid`, put back after each tile). The big pinned side view keeps both, because moving and turning objects there is the point of a flat view.
- **The FPS counter no longer covers the first tile's drop-down:** that drop-down sits beside the counter.
- **Tile choices are remembered** in this browser (`sceneroom.peekTiles.v1` in localStorage, read after the first render, checked with `parsePeekTiles`; damaged or blocked storage falls back to Top, Front, Right, Perspective). A per-person convenience, so not saved in the project.

## UVs and seams: plan written (2026-11-18)

- The plan is in `docs/editor/UVS-AND-SEAMS.md`: one-button Unwrap (smart projection first, conformal maps along seams second), a checker view, a read-only UV window, seams like creases, mesh format version 3 with optional UVs and seams, tools that do not know UVs remove them with a message at first, and difference-based undo as step 8b. Five decisions are open for the owner (first method, tools and UVs, where the UV window lives, when UVs are made, order against sculpting).

## UVs, sub-step 1: the checker view and UV data

- **Mesh format version 3** (see SCENE-FILE-FORMAT.md): a 24-byte header with flags (bit 0 = UVs; the other bits are reserved so seams can be added without a version 4) and P * 8 bytes of UVs. Written only for a mesh that has UVs, so every existing mesh keeps its bytes and fingerprint. `ShapeMesh` gets an optional `uvs`.
- **Making a mesh from a built-in shape keeps its UVs** (`geometryToMesh` reads the geometry's `uv`), so the checker works on converted shapes and cubes already have a usable (per-face) map. Meshes with UVs put a `uv` attribute on their geometry, so GLB export writes `TEXCOORD_0` (tested both ways).
- **Modifiers:** bend, twist, taper, stretch, noise keep the map; Mirror and Array copy it; Smooth and Thicken drop it for now (they will interpolate it in step 5 of the UV plan).
- **Tools that do not know UVs drop them, and say so once** ("Divide removed the UV map of Cube ..."): wrong UVs are worse than none. Moving points keeps the map (the surface moved, the map did not). Teaching the tools UVs one by one is sub-step 5.
- **UV checker:** a view setting (not saved) with its own switch PER OBJECT: a checkbox with a reset button in the Inspector's Surface section and a Checker button in the edit panel's View group. It draws a checkerboard (8 by 8 cells, one picture over the whole 0 to 1 map) in place of the object's colour. (First version: one global switch applied to the selected objects; found in the first browser check to be confusing, because a newly added plane showed the checker and the cube lost it when deselected.) Turning it on says so when that object has no UV map, because it cannot be shown on it.

## UVs, sub-step 2: seams

- **Stored like creases, without a value:** `ShapeMesh.seams` is a list of point pairs (the two ends of an edge; any point on a spot names it). Mesh format version 3 has them behind flag bit 1 (a mesh with seams but no UVs is also version 3); the count is read from the data and checked to be inside it before anything is allocated.
- **They ride along wherever creases do** (`packages/shared/src/seams.ts` has `setSeams`, `edgeSeams`, `remapSeams`): kept when points keep their numbers (move, extrude, edge extrude, flip, fill, bridge, Thicken), renumbered when points are removed (delete points and faces, merge, weld, bevel), cut into pieces when an edge is split (Loop cut, Divide), copied by Mirror and Array. Smooth does not carry them (the modifier output is only shown, and Make mesh keeps the seams of the mesh it started from).
- **Mark seam and Clear seam** are in a new UV row of the edit panel; they work on the selected edges (both ends selected), are one undo step each, keep the UV map, and do nothing (no undo step) when nothing would change. Seams are drawn in red over everything else in edit mode (the overlay has an eighth child for them).
- **Not yet:** nothing uses the seams until the Unwrap steps (3 and 4 of the UV plan).

## UVs, sub-step 3: Unwrap, packing and the UV window

- **Smart unwrap** (`packages/shared/src/unwrap.ts`, `smartUnwrap`): faces are grouped into charts by growing from the biggest face, adding a neighbour while it points within 66 degrees of the chart's average direction; marked seams are never crossed; neighbours are found by spot, so faces with separate points on one spot still join. Each chart is projected flat along its average direction in real size (a right-handed basis, so no face flips), turned a quarter if tall, scaled by ONE common factor (equal texture sharpness everywhere) found by bisection, and packed by shelves into the 0 to 1 square with a 2 percent margin. A point used by two charts is split in two. Creases and seams follow their points.
- **No settings in the first version:** one button, the defaults. The angle limit and margin exist as options in the function and become Advanced settings later.
- **Shading across the cuts:** splitting a point would show the cut as a line in the shading (each copy gets normals from its own side only). For meshes with UVs, points on one spot whose normals differ by less than 40 degrees now share their average normal (`smoothAcrossSplitPoints`); real corners (a cube's edge) keep two. Meshes without UVs are shaded as before.
- **UV window** (`UvWindow.tsx`): a read-only picture of the map in the corner of the 3D view (button in the UV row): the 0 to 1 square, every island in its own colour found from shared points (`uvIslands`), seams in red. Editing islands in it is sub-step 6.
- **Not yet:** the careful unwrap along seams (conformal maps, sub-step 4), stretch colours, and keeping the map through the other tools. Known limit: projection distorts curved surfaces (a sphere's chart is stretched near its edge); the checker shows it.

## UVs, sub-step 4: Unwrap along seams (conformal) and the stretch view

- **Method:** least squares conformal maps (LSCM, `packages/shared/src/lscm.ts`). Each piece (faces joined without crossing a seam) gets two equations per triangle from its own flat drawing (the weights are the differences of the other two corners divided by the square root of twice the area); two far-apart border vertices are held, everything else is solved by conjugate gradient on the normal equations with a diagonal preconditioner, starting from the planar projection. The result is turned to the right winding, scaled to the surface's real area (so the texture is equally sharp on every piece), turned along its principal axis and packed with the same shelf packer as Unwrap.
- **Wedges:** a spot cut by a seam must be two vertices on the map, one per side. Triangle corners round one spot that are joined without crossing a seam share a wedge (union-find); points shared across a seam are split first (`splitPointsAtSeams`), so a point has one place on the map. (The first version identified vertices by position and could not pull a cut apart; found by the first test, a pipe cut along its length.)
- **Refusals in plain words:** a piece with no border (closed) cannot lie flat, and the message says to cut it open with seams (or use Unwrap); more than 60 000 triangles is refused (use Unwrap). A piece that cannot lie flat without folding (a ring with no cut across it) still gets a map; the number of turned-over faces is reported and shown red in the UV window.
- **Stretch** (`uvStretch`): per face, the worse of the shape change (1 minus the ratio of the two stretch directions, 0 for a conformal map), the size change against the average share of the map (twice or half is 1) and a turned-over face (1). The UV window has Pieces and Stretch modes (green to red).
- **Not done:** relaxing the map, pinning points, rotating pieces for tighter packing; Unwrap along seams does not keep an existing hand-made map.

- **Outline** (found in the first browser check of Unwrap along seams): an edge loop cannot go round the rim of a lid, because loops run through squares and a lid is a fan of triangles, so a capped cylinder could not be cut open with the tools at hand. `outlineSelection` (Adjust row) selects the edges round the selected faces: select the lid (face mode, Alt-click), press Outline, get the rim. A face counts as selected when all its corners are; the result is the points of edges with exactly one selected face beside them. Known limit: an edge inside the region that joins two outline points is selected as well.

## UVs, sub-step 5: the tools keep the map

- **Divide and Loop cut interpolate** the map exactly: a new point on an edge lies between the UVs of the edge's two points; an interior point of a Divide is the bilinear (square) or barycentric (triangle) mix of the corner UVs. Tested with a map that is a straight-line function of position: every old and new point stays exactly on it.
- **Tools that remove or join points renumber the map** with the points (delete points and faces, merge, weld); **flip and bridge** leave it unchanged (flipped faces show as turned over in the Stretch view, which is true on the map); **fill hole** puts the new middle at the middle of the rim's UVs.
- **Tools that copy points copy the UV of the source point** (extrude, inset, edge extrude, Thicken): the cap and the inner shell are right; the new WALLS are smeared along the map (zero width) until the object is unwrapped again, and the Stretch view shows them red. Projecting walls onto the map would overlap other pieces; smearing is honest and simple.
- **Bevel:** a cut point takes the UV of its own face's corner, a strip point lies between the UVs of the two faces it joins, a corner fill point is the average of its border.
- **Smooth still drops the map** (with no message, because a modifier only changes what is shown): it merges points that share a spot into one, which a UV seam cannot survive. It needs the subdivision to work per point, a bigger change, left for later. The safety net stays: a tool that hands back a mesh with no map still gets "removed the UV map" (tested with a stand-in).

## End-to-end tests with Playwright (2026-11-18)

- **Why:** unit tests cannot see the UI, and most bugs the owner found by hand were UI flow bugs (a panel that never appeared, a button pushed out of sight, a wrong colour in a tile). A real browser that clicks through the editor catches those before they are shown. It also lets Claude look at screenshots of what it built.
- **What:** `@playwright/test` 1.65.1 (latest on the npm registry on 2026-11-18, checked), a dev dependency of `apps/web`; tests in `apps/web/e2e/` (`*.spec.ts`, excluded from Vitest); `pnpm test:e2e` from the repo root. NOT part of `pnpm test` and not yet in CI (it needs a browser and takes minutes); to be added to CI later.
- **The browser** is Playwright's own Chromium (chromium, headless shell and ffmpeg, 586 MB), kept in a folder outside the repo (on the owner's PC, on an external disk) through the environment variable `PLAYWRIGHT_BROWSERS_PATH`. It must be set for `npx playwright install chromium` and for every test run (`export PLAYWRIGHT_BROWSERS_PATH=...`); the path is a machine setting and is not written in any committed file. Nothing is installed in the default cache on the main drive.
- **WebGL in a headless browser:** Chromium starts with the SwiftShader software renderer (`--use-angle=swiftshader`), so the 3D view draws with no graphics card (slow, a few frames per second, but it works and the screenshots show the real scene).
- **One test at a time, against the running dev server** (`reuseExistingServer`); each test makes its own project through the home screen, so tests do not share data.
- **First finding:** at the default left panel width (288 px) the Add button was pushed out of sight by the Import button's label. The panel is now a container: below 340 px wide the Import button shows only its icon (still named "Import" for screen readers and tooltips).
- **Lesson:** adding a dependency re-links `node_modules`, which breaks a running dev server (its Next.js folder is renamed): restart the dev server after installing anything.

## What the first browser tests found (2026-11-18)

Building a hand through the real buttons (a cube palm, its front face divided into a 5 by 5 grid, five digits extruded and bevelled, then Unwrap) found five real problems that the unit tests could not see. All are fixed and covered:

1. **Add button hidden at the default panel width** (the Import label pushed it out): the Import button shows only its icon in a narrow panel.
2. **The Controls card overlapped the tool dock** in a window under about 1080 px wide: the card now stands above the dock when the 3D view is narrow.
3. **After Divide, the Extrude settings never appeared** (any tool after another): the edit bar picked the first settings session it found, and old sessions are not cleared when another tool starts. `activeOperation` now picks the session whose undo-history length matches the history's length now.
4. **Divide of one face left the surface open:** the neighbouring faces did not use the new edge points (24 open edges on a cube). The faces next to a divided face are now cut into a fan round a middle point through those points (a shared point stays shared, a hard edge gets its own copies), so the surface stays closed.
5. **Bevel with 2 or more segments made edges shared by four faces** where two bevelled edges meet a plain edge (a fingertip, the rim of a face): the two strips share one end curve there, and the code filled the empty gap with zero-area triangles. A border with no area is now skipped. Tested for segments 1, 2, 3, 5 and for all twelve edges of a cube.

Also learned: a test that clicks a button before the last change was stored races the app (a slider stores its value a moment after it is used); the helpers wait for the mesh to settle. The test seam (`window.__sceneroom`, `apps/web/src/testHooks.ts`) reads facts about the mesh and selects points by position (clicking exact faces by pixel would be fragile); it is not installed in a production build.

- **Known limit found while modelling the realistic hand:** dividing two neighbouring faces separately with different numbers of cuts (a front face in 5 columns, then a side face in 3 rows) leaves the shared edge with two different sets of points, so the surface is open there. Dividing the WHOLE mesh once (nothing selected) gives every side a matching grid and keeps it closed; the hand recipe does that and then picks squares from the grids. A way to stitch two different divisions is not built (it would need the faces next to an already-divided face to be re-cut as well).
- **The hand recipe** (`apps/web/e2e/hand.spec.ts`): Divide the whole cube (cuts 4); Extrude the back face with a taper for the wrist; for each of four fingers pick three squares of the front grid, Inset (72 percent) so neighbours stay apart, Extrude in three segments with a taper (78 percent), and curl the tip; the thumb is a square of the side grid, inset and extruded, then turned towards the fingers; Unwrap (checked: closed, a map, nothing folded); palm proportions (1.7, 0.6, 2.0) and a turn; skin colour; Smooth (2 levels). The finished hand is saved to `apps/web/e2e-output/hand.sceneroom`. It is a stylised hand, not a realistic one: fingers are parallel, no knuckle creases or nails, and the Smooth modifier removes the UV map.

## Polish, CI and the person scenario (2026-11-18)

- **Info messages fade** (`INFO_MESSAGE_SECONDS` = 8 in `importStore.ts`): "Cube is now an editable mesh" used to stay on screen for the whole session. An error stays until dismissed; a newer message is never removed by an older timer.
- **Browser tests in CI:** a separate `e2e` job in `.github/workflows/ci.yml` (Ubuntu, Chromium installed with its system libraries, `pnpm test:e2e`, the report and screenshots uploaded when a test fails, 25 minutes at most). It cannot be run from this PC; its first real run is the next push, so the first result may need a fix.
- **The person recipe** (`apps/web/e2e/person.spec.ts`), all from one cube: Divide the whole mesh (cuts 4); legs from two squares of the bottom (Inset, Extrude in three segments with a taper, then a short wider extrusion for the foot); arms from two squares of each side near the top (the same, the tip lowered, then a short wider extrusion for the hand); a neck from the top that flares out (Extrude with a scale of 215 percent) and a head pushed up from it; Unwrap (checked: closed, a map, nothing folded); proportions (0.9, 1.3, 0.5); colour; Smooth. The person is saved to `apps/web/e2e-output/person.sceneroom`. A stylised mannequin, not a realistic person: legs are short and thin against the torso, and Smooth removes the UV map.
- **Test helper lesson:** pressing Extrude twice in a row leaves the previous "Extrude settings" panel on screen until the new extrusion starts, so a test (or a very fast person) can type into the old one. The helpers wait for the new extrusion to start (the mesh changes) before typing.

## Hide and show (2026-11-20)

- **View-only, by triangle.** Hide keeps a list of hidden triangle numbers (plus the points left with nothing to show them) in `editStore.hidden`. The stored mesh never changes and hiding is not an undo step. Whole triangles, not points, are hidden so that in Faces mode hiding one face does not take its neighbours with it. Points mode hides every triangle around a selected point (like Blender); Edges and Faces mode hide only triangles whose three corners are all selected.
- **How it reaches the screen:** `MeshEditor` swaps the edited geometry's index for the visible triangles (and puts the original back on cleanup), then builds the wire overlay from it. Display, wire lines, the X-ray depth test, edge and face picking all read that geometry, so they skip hidden parts without changes. Point clicks and box select filter the hidden points explicitly, and the overlay gives them no dot. Tools read the stored mesh and act only on the selection, which never contains hidden points.
- **Fingerprint rule:** hidden parts are numbers, so they are valid only while the triangles are the same. `topologyFingerprint` (point count, index length, FNV hash of the triangle list) is stored with them; when a new geometry arrives with a different fingerprint (Divide, Extrude, Bevel, Delete ...) everything is shown again with a message. Moving points keeps the fingerprint, so you can edit behind hidden parts. Leaving edit mode shows everything. Not done: keeping hidden parts hidden through topology-changing tools.
- **Keys:** H hide, Shift+H hide others, Alt+H show all. Show all selects the points that were hidden.

## Texture painting (first slice)

- **A texture is an asset, like a mesh.** The painted picture is a PNG stored in asset storage under its SHA-256, listed in `scene.assets` with type `texture`, and an object points to it with `material.colorMap` (an id, or null). Undo only changes that id, so strokes cost one PNG each in storage and nothing in the undo history; saving drops pictures that no object uses (`pruneUnusedMeshAssets`).
- **Painting works on editable meshes with a UV map.** Built-in shapes become meshes through Edit points; a mesh without a map gets a plain message to Unwrap. Painting is not allowed while editing points (both want the clicks).
- **The picture replaces the colour.** The first stroke starts from a flat picture of the object's colour, so nothing jumps. After that the colour picker no longer changes the look (the map is drawn untinted); Remove painting brings the colour back.
- **Overlapping dabs add up** (airbrush), the stroke is not flattened to one layer. Simple and fast; a "stroke opacity cap" would need a second buffer per stroke.
- **Left button paints, right orbits.** The camera's left-drag pan is turned off while painting.
- **GLB export:** the colour map goes into the export as the material's base colour texture (white base colour, so it is not tinted), read from the same texture cache the screen uses; if the file cannot be read the object exports with its plain colour. glTF flips the picture as needed (`flipY`), so the UV map still fits.
- **Erase and fill:** the picture has no transparency, so Erase paints the object's own colour (the colour it had when paint mode began) and Erase all / Fill all cover the whole picture with it or with the brush colour, as one undo step each.
- **Roughness and metalness:** one more picture, `material.surfaceMap`, in the glTF layout (green = roughness, blue = metalness; red unused). It starts as an even picture of the object's own two slider values, so nothing jumps. While it exists the object is drawn with both sliders at 1 (three.js multiplies slider by picture), and the GLB gets the same picture as `metallicRoughnessTexture` with factors 1. The brush limits itself to one channel (`channels` in `paintSegment`), so painting roughness never touches metalness. The Colour and the Roughness/Metalness choice are two sessions on two pictures (switching stores the first one); Remove surface painting brings the sliders back. The picture is not sRGB (plain numbers).
- **Not yet:** layers, painting other maps (normal, emissive), baking.

## Baking (first slice: normal map)

- **What it does:** for every pixel of the baked mesh's UV map, a ray starts just outside the surface (the "cage") and goes inwards; where it meets the dense mesh, that surface's normal is written into the pixel in tangent space (red = along u, green = along v, blue = out of the surface; 0 to 1 for -1 to 1; green up, the OpenGL way glTF and three.js use). A pixel whose ray hits nothing stays flat (128, 128, 255) and is counted in the message.
- **Data:** the result is one more picture, `material.normalMap` (a `texture` asset like the painted ones), shown through the material's `normalMap` and exported as the glTF normal texture. Bake is one undo step; Remove normal map takes it off.
- **Rays:** `rayMesh.ts` builds a BVH (a tree of boxes, median split, four triangles per leaf) so each ray tests only a few triangles; checked against brute force in the tests. The old "From centre" Shrinkwrap test still goes through every triangle (fine for a few points; baking casts a million rays).
- **Normals:** `cornerNormals` gives each triangle corner a smooth normal made from the faces around it that turn less than 60 degrees from it (area-weighted, points on the same spot count as one), so curves are smooth and sharp edges stay sharp. Used for the baked mesh and for the dense one.
- **Frame:** the tangent comes from the UV map per triangle, turned square to the smooth normal; the bitangent follows the direction of v. This is the same frame three.js builds for a normal map without stored tangents.
- **Not a worker yet:** the bake runs in slices of 20 000 pixels on the page with a progress bar and Cancel, so the page stays usable. A Web Worker is the next step for big dense meshes (plan step 10).
- **Edges:** after baking, the picture is spread 4 pixels past the edges of each map piece so seams and filtering do not show the flat colour.
- **Not yet:** ambient occlusion and colour bakes, a different cage per object, a "use the dense object's low-res normals" option, baking more than one object at once, and the baked mesh's modifiers (they are ignored).

## Online part: collaboration first, designed before built (2026-11-21)

- **Order changed:** the owner chose to build collaboration (Phase 7) before the database and accounts (Phase 6 and 8). Documents are saved in a local file database (SQLite) at first; Postgres arrives with accounts at step M8, when the owner installs Docker Desktop. Reason: two windows editing one scene is the core value and the best demo; a private share link (an unguessable token with a role) is enough to try it before accounts exist.
- **The design is in `docs/backend/COLLABORATION.md`:** one Yjs document per scene plus one for the project; the scene is a map of objects with per-field maps for `transform` and `material`; a sync layer beside the Zustand store that writes only the difference and checks every incoming change with Zod; big files by content hash over HTTPS, never through the document; one editor per object as a courtesy lock through awareness; per-user Undo with `Y.UndoManager` instead of scene snapshots (snapshots stay for local-only projects until the new one has proved itself); two permission stages (link, then accounts), always checked on the server.
- **Why compare-and-write instead of turning every store action into a document action:** the 100-plus existing actions and the pure functions keep working unchanged; only one new layer is written and tested. Cost: a compare per change (cheap for a few thousand objects; measured at step M3 before it is trusted).
- **Why a CRDT (Yjs) and not a server that decides, and why not a hosted product (Liveblocks, Firebase):** offline work and automatic merging, data on infrastructure we own, and the owner is learning how these pieces work. Details and the alternatives: `docs/overview/WHY-THESE-TOOLS.md`.
- **Written down so it can be checked:** the unverified parts (Hocuspocus 4.x API details, Yjs with our biggest scenes) are listed in `COLLABORATION.md`, section 12, and are checked at steps M2 and M3 by reading the library docs and measuring.
- **A new rule for the docs:** each new tool gets a "why this and not the alternatives" entry in `WHY-THESE-TOOLS.md`, and each larger feature gets a diagram in `docs/diagrams/` (already in `CLAUDE.md` for features; now also for tools).

## Collab server (step M2, built 2026-11-21)

- **Where:** `apps/collab-server`, a plain Node program (run with `tsx`) around Hocuspocus 4.9.0. The Hocuspocus API was read from its installed type definitions, not guessed: `onAuthenticate` (throw to refuse, `connectionConfig.readOnly = true` for viewers), `onLoadDocument`, `onStoreDocument`, `websocketOptions.maxPayload`.
- **SQLite through `node:sqlite`, not `better-sqlite3`** (changes the plan in `COLLABORATION.md`): `node:sqlite` is built into Node, so there is no package with a native build (pnpm blocks install scripts here, and approving one is a machine-level choice). It is marked experimental by Node (a warning is printed at start), which is acceptable for a temporary store: everything goes through the small `DocumentStore` interface (`store.ts`), so Postgres at step M8 is one more class. Checked on Node 23.11 here; CI and the pinned version are Node 24 (not run on 24 locally).
- **Link tokens (permissions stage A):** `payload.signature`, the payload `{ project, role, expiry? }` and an HMAC-SHA256 signature made with `COLLAB_SECRET`. Compared with `timingSafeEqual`. A token opens documents of its own project only. Not encrypted (readable), only tamper-proof. **Known limit:** a link cannot be revoked before it expires, except by changing the secret (which cancels all links); proper revocation comes with accounts (M8).
- **Limits:** `maxPayload` (default 1 MiB per message, applies before login) closes the connection of an oversized message; a document over `MAX_DOCUMENT_BYTES` (default 20 MiB) is not saved and an error is logged. The size is checked when saving, not on every message: a client could briefly grow the in-memory document past the limit before the next save is refused. Acceptable for stage A, to revisit with accounts.
- **What the server checks inside a document:** it does not refuse invalid objects (a client could still send them); when saving a scene it reads it with the shared Zod schemas and logs what is invalid. Clients drop invalid objects when reading (M1). Refusing them on the server is a possible later step.
- **`esbuild: false` in `pnpm-workspace.yaml`:** `tsx` pulls in esbuild, whose install script pnpm blocks; esbuild works without it (the script is only a check). Same treatment as `sharp` and `unrs-resolver`.
- **Tests:** unit tests for names, tokens, store and settings, and an integration test that starts the real server and connects real `@hocuspocus/provider` clients: edits reach another editor, bad tokens are refused, a viewer cannot change anything (checked by switching the rule off and seeing the test fail), documents survive a restart, oversized messages close the connection. 41 tests.
- **Script name:** `make-token`, because `pnpm token` is a built-in pnpm command.

## Editor sync layer (step M3, built 2026-11-21)

- **Where:** `apps/web/src/collab/`. `sceneBinding.ts` is plain logic (no store, no network, no React) so it is tested with two plain Yjs documents; `collabSession.ts` adds the offline copy and the connection; `startCollab.ts` ties it to the stores; `collabStore.ts` holds the status for the badge; `collabParams.ts` reads the address.
- **Going online is switched on by the address** for now: `/p/<projectId>?collab=ws://server&token=...` (and `&scene=<id>` to open a shared scene in a browser that does not have the project yet; the project is then created empty and filled by the sync). Share links (step M7) will make these addresses. The values are checked with Zod (`ws://` or `wss://` only). The token goes to the server named in the same link, which is fine while links come from the owner and is to be replaced by a configured server address in M7.
- **Only the open scene is shared** (one document per scene, `scene:<projectId>:<sceneId>`). The scene list, scene names and prefabs are the project document (a later step). Opening another scene tab moves the sharing to that scene's document; the store counts scene swaps in `sceneEpoch` so the sync can tell "another scene was put in" from "the scene was edited".
- **The first meeting (who writes first):** after the browser's own copy of the document is loaded, the editor takes the shared scene if the document has one (the shared copy wins), and writes its own scene only when the server says the document is empty (and leaves a `meta.seeded` note, so an emptied scene is not mistaken for a new one). Changes made in a scene before this first meeting are not written. Edge case accepted: two people opening a brand new shared scene at the very same moment could both write their scenes.
- **Editor to document:** every store change tells the binding the new scene; changes within 50 ms are written together (`delayMs`), as one transaction marked `LOCAL_ORIGIN`, only the fields that differ (M1). **Document to editor:** a change not marked local is read back (checked with Zod; invalid objects are dropped and logged), merged with `shareUnchanged` so objects that did not change keep their identity (the 3D view redraws only what changed), and put in the store with `applyRemoteScene` (no undo step, selection keeps what still exists). A change that is still waiting is written before reading, so it is never lost. It is also written when the page is hidden or closing (`pagehide`, tab hidden): found by a browser test where a reload right after an edit lost it, because the browser's copy of the document was behind the project autosave.
- **Undo and Redo were switched off while online in M3** (they put back a whole earlier scene, which would also undo other people's work). M5 turned them back on, per person: see "Per-person Undo and the edit lock" below.
- **The browser keeps its own copy of the document** (`y-indexeddb`, database `sceneroom-collab:<document name>`), so a reload or a lost connection does not lose changes, and they are merged when the connection returns. This is separate from the project autosave (which still saves the whole project in the browser as before).
- **Not shared yet:** big files (an imported model or an edited mesh's data arrive as objects without their file: step M4), selection and presence (M6), who may edit a mesh (M5). A viewer's edits are ignored by the server but still show on the viewer's own screen until the page is reloaded (the viewer UI is locked in M7).
- **Tests:** 17 unit tests of the binding with two documents and a cut-able network (first meeting, echo, merge, offline work, pending change not lost, invalid data, destroy), and three browser tests with two (and three) separate browser contexts against a real collab server (`e2e/collab.spec.ts`). The collab server for the browser tests runs on port 1235 with a memory database (`e2e/collabSettings.ts`, `playwright.config.ts`).
- **Script name:** the collab server's script is `serve`, not `dev`, so that `pnpm dev` (which runs every package's `dev` through Turborepo) does not start it and fail for lack of a secret.

## Files online (step M4, built 2026-11-23)

- **Where the files go:** the collab server also answers `GET`, `HEAD` and `PUT` at `/files/<projectId>/<fileId>` (`apps/collab-server/src/fileRoutes.ts`), on the same port as the WebSocket. Plain HTTP, not the WebSocket, because files are big and a request per file is simple and cacheable. The server's request handler is wrapped: the file routes answer first, everything else goes to Hocuspocus as before.
- **The file id is the SHA-256 of the bytes, and the server checks it:** an upload whose bytes do not hash to the id is refused (400), so nobody can store other bytes under an id. The browser checks again on download and throws away a file that does not match.
- **Same tokens as the documents:** `Authorization: Bearer <link token>`; the token must be for the project in the address; `PUT` needs an editor, `GET` and `HEAD` accept a viewer. No token or a bad one is 401, another project's token 403.
- **Limits, checked on the server:** `MAX_FILE_BYTES` (default 50 MiB, the editor's own limit for a model; the body is counted while it is read, so a huge upload is cut off) and `MAX_PROJECT_FILE_BYTES` (default 500 MiB per project). Files of one project are not visible to another (the project id is part of the path; ids and project ids are checked before they touch a path).
- **CORS:** the web page (port 3000) and the server (another port) are different origins, so the browser asks first (`OPTIONS`). Answered only for the origins in `ALLOWED_ORIGINS` (default `http://localhost:3000`).
- **A folder now, R2 later:** `FileStore` is an interface (`fileStore.ts`) with a folder version (`FILES_DIR`, written under a temporary name and renamed, so a half-written file is never read) and a memory version for tests.
- **Patches travel as whole meshes.** A big mesh edit is stored locally as a patch on an earlier mesh, but its id is the hash of the WHOLE mesh. So the sender expands the patch to the whole mesh (`bytesForFile`, already used for saving a project file) before uploading, and the id still matches. The receiver stores the whole mesh.
- **Sending is driven by what the scene refers to,** not by every file ever stored (`fileUploader.ts`): after a change to the scene's file list, and again when the connection comes back, the files the scene refers to that you have and the server does not (asked with `HEAD` first) are sent, two at a time. A picture that was painted over before its turn is skipped. Failures are logged and tried again after 10 s.
- **Receiving is on demand** (`onlineAssetStorage.ts`): the app's `assetStorage` is wrapped for the time the project is online. A file that is not in your own storage is downloaded when something asks for it, kept, and not downloaded again. If the server does not have it yet (the sender is still uploading) it is asked again after 0.5, 1, 2, 4, 8 and 16 s; after that the answer is "missing" for 30 s (the existing placeholder shows), then it tries again. This replaces the design's strict "upload first, reference second": the order is not guaranteed, but the retry makes it not matter.
- **Not done:** removing files nobody refers to any more (the assets list is add-only), a download progress indication, uploads that continue after the page is closed (a file made just before closing is sent when the project is next opened online and the connection is up).
- **Tests:** server: 14 tests of the routes with a real HTTP server (upload and download, hash mismatch, viewer, tokens, other project, size and project limits, bad ids, other methods, CORS, Hocuspocus still answering) and a folder store test; browser side: 18 tests of the file client (fake server), the online storage (download, cache, retry, give up) and the uploader; one two-window browser test where an unwrapped mesh made in one window is selected and read in the other from the downloaded file.

## Per-person Undo and the edit lock (step M5, built 2026-11-23)

- **Undo online takes back only my own change, field by field, without the Yjs `UndoManager`** (changes the design in `COLLABORATION.md` section 8). The editor already has an undo history that everything else relies on (45 actions record into it, the mesh tools compare `history.past.length`, the top bar shows step labels). The `UndoManager` has its own stacks, merges changes by time (so the labels would be lost) and works on document operations, so using it would have meant rebuilding all of that. Instead: `undoOwnChange` and `redoOwnChange` (`packages/shared/src/selectiveUndo.ts`, pure and tested) take the scene before a step and the scene after it and apply the difference to the CURRENT scene, only where the current value still equals what the step set. The history stacks, labels and selection behave exactly as before; only what Undo does to the scene differs.
- **What "my own" means:** a field goes back only if nobody has changed it since (theirs wins, and a message says part of the step was left). An object I created is removed when I undo (with its children, even ones others added under it); an object I deleted comes back (at the top level if its parent has been removed meanwhile); a re-parent that would make a loop is skipped. Files stay in the scene's list either way (they are add-only online).
- **Where the scene after a step comes from:** the history keeps only the scene BEFORE each step. `watchHistory` (`collab/collabHistory.ts`) notices when a step is recorded (every action records the step and changes the scene in one store update, so the scene at that moment is the scene after it; a finished drag is one step) and remembers it beside the entry in a `WeakMap`. Steps recorded before the project went online have no "after": reaching one drops it with a message, because undoing it could undo other people's work.
- **Redo** puts the step back the same way, again leaving other people's later changes.
- **One editor per object (the courtesy lock):** `collab/editLocks.ts`. Entering Edit points, Paint or Bake announces `{ nodeId, mode }` in the person's awareness record (not saved; it disappears with the connection, so the lock cannot get stuck). Everyone's editor reads the others' records (checked with Zod, they come over the network) and refuses to start those modes on a held object with a message naming who and what, and the hierarchy row shows a small badge with their name. Moving, colouring and every other change stay open to all. It is enforced by the editor, not the server (the server cannot see inside a file): a courtesy, not security.
- **Entering at the same moment:** both are let in before the other's record arrives; then the one with the lower client number keeps the object and the other is taken out (edit mode and painting; a running bake is short and is left to finish).
- **Names are "Guest N" for now** (N from the client number); real names and colours are step M6.
- **Tests:** 12 tests of the selective undo functions (own change only, same field wins for the other person, creations, deletions, loops, environment, files, redo); 8 tests of Undo and Redo through the real store while online (labels and counts, drags, steps from before going online, selection); 8 tests of the locks with a fake awareness (garbage records, lowest client number, destroy); two browser tests with two windows: Alice's Undo removes only her cube, and a second person is told and cannot edit a mesh someone else is editing.

## Presence (step M6, built 2026-11-23)

- **What is shared, in the awareness record (never saved, gone with the connection):** name, colour, selected object ids (at most 100), the 3D pointer position, and (from M5) what is being edited. Everything read from other people's records is checked with Zod (`presence.ts`): a name longer than 100, a colour that is not `#rrggbb`, more than 100 selected ids or a pointer further than 10 000 units from the middle make that record count as invalid and it is skipped, so a hostile or broken client cannot flood another's screen.
- **Names:** a person chooses one by clicking their own circle in the top bar (kept in this browser's local storage, up to 30 characters, spaces tidied); until then "Guest N" from the client number. Every changeable value has its reset: "Reset name" goes back to the guest name. No accounts yet, so a name is a label and not an identity (anyone can call themselves anything; accounts come in M8).
- **Colours:** one of eight, picked by the client number, not chosen by the person. Two people can share a colour when there are more than eight in a scene.
- **What the others see:** coloured circles with initials in the top bar (up to four, then "+N"); a small circle in their colour on each row of the scene list that they have selected; a box in their colour round each object they have selected in the 3D view (your own selection stays the amber outline); and their pointer as a small ball with their name, gliding to where it moves.
- **The pointer:** sent at most ten times a second, only when someone else is in the scene, as the first object under the mouse (raycast against the registered scene objects only) else the ground plane (within 200 units). Leaving the 3D view sends "no pointer".
- **No redraw storm:** the list of people (names, colours, selections) is reported only when it changed; pointer moves go to a separate list that only the pointer balls read.
- **Same scene only:** awareness belongs to a document, and there is one document per scene, so "who is here" means the people in the same scene. Showing who is in which scene tab needs the project document (a later step).
- **Tests:** 12 tests of the presence functions (names, colours, reading and refusing records, reporting only real changes, destroy), 4 of the saved name, and a two-window browser test (names, the selection marker, the pointer label, reset).

## Share button and links (step M7, built 2026-11-23)

- **Who may make links, with no accounts yet:** the first person to share a project becomes its **owner**. Their browser makes a random 64-character owner key (kept in its local storage, never shown) and sends it with the first `POST /share/<projectId>`; the server keeps only the SHA-256 fingerprint (`ownerStore.ts`, a table in the SQLite file). After that only that key can make links or cancel them (compared with `timingSafeEqual`). The project id is a random UUID, so someone else claiming it first would need to know it. **Known limits:** if the owner clears their browser storage the key is lost and nobody can make links for that project any more (existing ones keep working); a project that was never shared can be claimed by anyone who knows its id; there is no rate limit on the share routes (the key has 256 bits, so guessing it is not a worry, but a flood of requests is not stopped).
- **Links are signed tokens, as in M2,** now carrying a **generation** (`g`). The owner can **cancel all links**: the project moves to the next generation, every token of an older one is refused (documents and files), and everyone connected to the project's documents is disconnected at once. **Closing the socket matters:** Hocuspocus's `closeConnections` only sends a "reset" for the document, and a browser answers by authenticating again on the same socket, which was NOT checked again, so a cancelled person stayed online (found by the browser test; the server-side test did not show it because its client opens a new socket). The server now closes the underlying WebSocket (code 4403), so the browser reconnects from the start and the cancelled token is refused. This is the revocation the M2 notes said was missing. Tokens made by hand (`make-token`) have generation 0 and keep working for projects nobody has claimed.
- **Where the secret lives:** only on the collab server. The browser asks the server (`POST /share/<id>`, with the owner key) and gets a token; it never sees `COLLAB_SECRET`. CORS is answered for `ALLOWED_ORIGINS` only; the code is shared with the file routes (`cors.ts`).
- **Choices in the Share box:** edit or view only, and how long the link works (7 days, 1 day, 30 days, or until the links are cancelled; the server accepts 1 to 365 days). The server address can be typed there (kept in the browser, with a "Reset server" button) or set with `NEXT_PUBLIC_COLLAB_URL` (`apps/web/.env.example`), default `ws://127.0.0.1:1234`, which only works on the same computer: the box says so.
- **The owner goes online with their own link** that does not expire (they can always cancel it with the others, and cancelling makes them a new one). It is saved in the browser per project, as is a link someone opens, so opening the project from the home screen later reconnects (`savedConnection.ts`). The link and the owner key sit in local storage in clear text; anyone with access to the browser profile has them. The address of a link holds the token, so it also stays in the browser history of whoever opens it.
- **View-only is now shown and enforced in the editor too.** The server already ignored a viewer's changes (M2). Now the editor knows (`onAuthenticated` scope), shows "Online, view only", puts back any change the viewer makes (the binding applies the document's scene over it, so an added shape vanishes), does not try to send files (the server would refuse), and refuses Edit points, Paint and Bake with a reason. A change flickers on screen before it is put back; locking the controls themselves would mean touching every action.
- **Only the open scene is shared** (the project document with the scene list is still to come), so a link opens the scene that was open when it was made; the Share box says so.
- **Tests:** 16 new server tests (owner claim, other keys, key sizes, bad bodies, expiry, cancelling: old links refused for documents and files, people disconnected, new links work, CORS, hand-made tokens) with the same check that the cancel and owner rules fail when switched off; owner store tests for the memory and SQLite stores including after a restart; 19 browser-side unit tests (addresses, link, owner key, saved connection, share client, viewer snap-back in the binding); three two-window browser tests (share and open a link and reconnect on reopening; view-only link; only the owner makes links and cancelling disconnects everyone).

## Accounts: design and tool choices (step M8, designed 2026-11-23, not built yet)

- **The owner chose GitHub as the login** (answer to a question on 2026-11-23) and to install Docker Desktop themselves. Docker was not installed on this PC when M8 was designed (`docker` command not found), so building waits for the owner.
- **Login library: Better Auth 1.7.27, not Auth.js.** Checked 2026-11-23: Auth.js (`next-auth`) v5 is still on the `beta` tag (5.0.0-beta.32) while `latest` is the old v4, and its own pages now say Auth.js is part of Better Auth and point new projects to it. Better Auth's peer ranges include Next 16 and Prisma 7 and it keeps users in our own Postgres. Not chosen: Clerk (a paid hosted service), Lucia and Supabase Auth (not needed once Better Auth is there). To re-check against the installed version when building: the CLI command and tables, reading the session in a Next 16 route, and the Prisma 7 generator output setting.
- **Database tools: Prisma 7.10.1** (`@prisma/client` and `@prisma/adapter-pg` `latest` is 7.10.1; the `prisma` CLI `latest` is an 8.0 release candidate, so never run it unpinned), `pg` 8.23.1, **Postgres 17** (`postgres:17-alpine`, tag found on Docker Hub, updated 2026-11-21). Prisma 7.10.1 needs Node 20.19+, 22.12+ or 24+: the project's pinned Node 24 is fine; the Homebrew Node 23.11 in the Claude shell is not, so builds use fnm's 24.22.2.
- **The collab server stays dumb about accounts.** The web app checks the session and the membership and signs a short-lived (1 hour) token; the collab server verifies it as it does today. Tokens are fetched by a function on every reconnect. The token code moves to `packages/link-token` because the web server now signs tokens too and it uses `node:crypto`. Removing a member is immediate for new tokens and within an hour for an open connection, or at once if the collab server is told to disconnect the person.
- **Accounts are optional.** With no `DATABASE_URL` the app runs as today (local projects, stage A links). A cloud project reuses the local project's id. Scene data stays in collab documents, not in the tables.
- **Full design, roles, flows, build order M8a to M8f and risks:** `docs/backend/ACCOUNTS.md`. Setup steps for the owner: `docs/dev/SETUP-ACCOUNTS.md`.

## 2026-11-23: Accounts step M8a built (database package)

- **`packages/db`** holds the Prisma 7.10.1 schema, the first migration (`20261123105625_init`), `createDb(url)`, the role rules and a seed script. The client is generated into `packages/db/src/generated` (ignored by git); `postinstall` runs `prisma generate`, so a fresh `pnpm install` rebuilds it.
- **Better Auth's four core tables are written by hand for now** (`user`, `session`, `account`, `verification`, from its documented core schema). Step M8b compares them with the output of Better Auth's own CLI and fixes any difference with a new migration.
- **Table names are lower case and singular** (`@@map`), roles are a Postgres enum (`owner`, `editor`, `commenter`, `viewer`), `ProjectMember` has the composite key (project, user), invitations store only `tokenHash` (unique).
- **Deleting rules (tested):** deleting a project removes its members and invitations; deleting a user removes their sessions and sign-in accounts and their memberships; a user who still owns a project cannot be deleted (`Restrict`); deleting the person who accepted an invitation keeps the invitation.
- **One place for "what may a role do":** `permissionsOf(role)` and `collabAccess(role)` in `packages/db/src/roles.ts`; routes never compare role names.
- **Prisma needs install scripts:** `allowBuilds` in `pnpm-workspace.yaml` now allows `prisma` and `@prisma/engines` (they fetch the migration engine).
- **Tests use the real Postgres** from `docker-compose.yml` (`docker compose up -d` first) and empty its tables, so they must only point at the development database. Without Docker running `pnpm test` fails in `packages/db` with a connection error.
- **Node 24 needed:** Prisma 7.10.1 does not run on Node 23, so run these commands under the pinned Node 24 (`.node-version`).

## 2026-11-24: Accounts step M8b built (sign in with GitHub)

- **Better Auth 1.7.27** is wired in `apps/web/src/server/auth.ts` (`createAuth(env, db)`): Prisma adapter for Postgres, GitHub as the only sign-in method (email sign-up is not offered, tested), and the `nextCookies` plugin last. One route, `/api/auth/[...all]`, answers sign-in, callback, sign-out and session.
- **Accounts are optional.** `getAccounts()` returns null unless all six variables are valid (`accountsEnv.ts`, Zod; problems name the variable, never its value). Then `/api/auth` answers 503 and the home screen shows no sign-in button, so a fresh clone and CI work as before.
- **Better Auth's tables match our hand-written ones.** A test compares `getAuthTables()` of the installed version with `schema.prisma`, so a Better Auth upgrade that needs a new column fails loudly. No migration was needed.
- **Server helper:** `getCurrentUser()` (`src/server/session.ts`) reads the session in server code (`headers()` from Next); routes in M8c use it.
- **Verified by hand:** the sign-in request returns the GitHub address with our callback `http://localhost:3000/api/auth/callback/github`. **Not yet verified:** the full round trip through GitHub (a test cannot do it); the owner tries it once in the browser.
- **The sign-in button is on the home screen only** for now; the editor's top bar gets the account state with the dashboard (M8e).
- **Docker must be running** for sign-in and for the `auth` and `db` tests; Docker Desktop does not start by itself after a restart.

## 2026-11-24: Accounts step M8c built (projects and members API)

- **Rules are plain functions, routes are thin.** `apps/web/src/server/projects.ts` holds `createProject`, `listMyProjects`, `getProject`, `listMembers`, `changeMemberRole`, `removeMember`, `deleteProject`; each takes the database and the person asking, and checks the role itself through `permissionsOf`. Routes only check sign-in, the request shape (Zod) and translate the result. Result type: success with a value, or failure with a status (400, 403, 404, 409) and a message.
- **"Not a member" and "no such project" both answer 404**, so nobody can learn which project ids exist. A member without the right gets 403.
- **Creating a project is safe to repeat.** The id is the local project's id; the same owner asking again changes nothing, another person's id is refused (409, also when two requests race: Prisma error `P2002`). A person may own at most 50 online projects.
- **One owner per project.** Roles can be changed only to editor, commenter or viewer; the owner's role cannot change, the owner cannot be removed or leave (delete the project instead). Members may leave themselves. Adding people is done with invitations (step M8e), so there is no "add member" route.
- **Only the owner sees members' email addresses**; other members see name, picture and role.
- **Changing routes check the site.** Sign-in uses a cookie, so a page on another site could make the browser send it along; a change request whose `Origin` header is not this site's address is refused (403). Requests without an Origin (tests, `curl`) are allowed; they carry no cookie from a browser.
- **Small bodies only:** bodies over 4096 bytes get 413 before parsing; bad JSON or a wrong shape gets 400 with the problems listed.
- **Tests share one database, so each file removes only its own rows** (`pt-`, `rt-`, `u-` user ids and fixed project ids). Earlier the tests emptied whole tables, which would break when `pnpm test` runs the db package and the web package at the same time.
- **Not done yet:** deleting a project does not yet tell the collab server to disconnect people (step M8e); nothing in the editor calls these routes yet (the dashboard and the token route come in M8d and M8e).

## 2026-11-24: Accounts step M8d built (signed tokens, online with your account)

- **`packages/link-token`** now holds `createLinkToken` and `verifyLinkToken` (moved with its 14 tests from the collab server; the collab server and the web app both import it). Server-only: it uses `node:crypto`. The project-id rule (`projectIdSchema`) lives there too.
- **The token route** `POST /api/projects/<id>/token` finds the person's role (`roleOf`), maps it with `collabAccess` (owner and editor: `editor`, commenter and viewer: `viewer`), and signs a token that expires in one hour. A non-member and a missing project both get 404. The answer carries `Cache-Control: no-store`.
- **Fresh token at every connect.** The Hocuspocus provider accepts a token function and calls it at every (re)connect, so the editor passes `fresh()`, which asks the web app each time: a changed role or a removed member takes effect at the next connect. File requests use `cached()` (one token reused until a minute before it expires) so a burst of uploads is not a burst of token requests.
- **An account connection stores no token.** `SavedConnection` is either `{ url, token }` (a link) or `{ kind: "account", url }`. `?online=account[&scene=<id>]` in the address opens a project with the account (the dashboard will use it); the Share box has "Put online with my account".
- **Not mixed with links for one project.** The collab server also checks a link generation (the owner's "cancel all links" counter, default 0). Account tokens carry generation 0, so a project whose links were cancelled with the old owner-key flow would refuse account tokens. A project uses one way or the other (as the design said); not enforced yet.
- **Test-only sign-in.** GitHub cannot be driven by a test, so `getCurrentUser()` accepts the header `x-test-user: <id>` only when `SCENEROOM_TEST_AUTH=1` and `NODE_ENV` is not `production` (unit-tested). Playwright starts the dev server with that variable and with `COLLAB_SECRET` set to the test collab server's secret (process variables win over `.env.local`). When a dev server was already running without them, or accounts are not set up (CI), the account browser test skips itself.
- **Browser test:** two or three people in separate browsers: the owner puts the project online with their account; a viewer sees it read-only; after the owner's role change the same person gets an editor token on reload and edits; a non-member is refused; a removed member is refused at the next connect. It reads and writes members with plain SQL through `pg` because Playwright's loader cannot read the generated Prisma client.
- **`/api/me`** answers who is signed in (200, 401 or 503, never cached). The Share box uses it, not Better Auth's browser hook, so the test header works there too.
- **Refusal message** now says "connection" (a link may be wrong or expired, or you may not be a member).

## 2026-11-24: Accounts step M8e built (invitations, dashboard, live disconnect)

- **Invitations.** The owner makes a link for one role (editor, commenter or viewer; never owner) that works 1 to 30 days (default 7). The secret is 32 random bytes in base64url (43 characters); only its SHA-256 is stored, so the database cannot give a link back, and the secret is shown once (`Cache-Control: no-store`). Up to 20 invitations may wait per project. It is used by **one** person: acceptance is one conditional database update (`acceptedAt` still empty, not revoked, not expired) inside a transaction with creating the member, so two people clicking at the same moment cannot both get in (tested). A used, revoked or expired link says which in words. A person who is already a member keeps their role and the link is not used up.
- **The preview is public** (`POST /api/invitations/preview`, a POST so the secret is not in a logged address): it shows the project's name and the role to whoever holds the secret, so the page can say what the link is for before sign-in. Nothing else is shown. Not rate-limited yet (the secret is 256 bits, so guessing is not a practical risk); rate limits come with deployment (M9).
- **The invite page** is `/invite/<token>` with `referrer: no-referrer`, so the secret is not passed on to other sites. Signed out: "Sign in with GitHub" returns to the same page; signed in: "Accept invitation" opens the project online.
- **How a new member knows which scene to open.** The shared project document (scene list) does not exist yet, so each project stores `entrySceneId`: the scene that was open when its owner put it online. The dashboard and the invite page open `/p/<id>?online=account&scene=<entrySceneId>`. A project put online before this column existed gets it the next time its owner puts it online (until then the invite page says to ask the owner).
- **The dashboard** is a list of "Online projects" under your local ones on the home screen: every project you are a member of, with your role. Nothing when signed out, when accounts are off, or when there are none.
- **The Share box has two modes, not mixed:** a project online with an account shows members and invitations (`AccountMembers`); one online with links shows the older link controls. The list refreshes when someone connects or leaves and every ten seconds.
- **Cutting people off at once.** Tokens from accounts now carry the user (`u`). When the owner removes a member, changes a role, or deletes the project (or a member leaves), the web app calls the collab server's `POST /internal/disconnect` with `{ projectId, userId? }`. The call is signed (HMAC of `timestamp.body` with `COLLAB_SECRET`, accepted within 60 seconds), so only the web app can make it, and it has no CORS headers, so no web page can. The collab server closes the matching sockets (code 4403); the browsers reconnect at once, fetch a token again, and the removed person is refused (a role change gets the new role). If the call fails or `COLLAB_ADMIN_URL` is not set, it is logged and the person is cut off at their next connect (within an hour): the database change is what decides.
- **Tests:** 12 rule tests and the route journeys against the real Postgres (including two people racing for one link), the signed request and the user claim, the collab server's route against real WebSocket clients (one person, a whole project, wrong signature, old time, no CORS), the web app's call, the client functions, and three browser tests (invite, join, dashboard, used link, live removal; a revoked link; the owner cannot be removed).
- **Not done:** rate limiting, a list of "who was removed", commenter-specific behaviour (commenters are read-only like viewers until comments exist), and the shared project document (scene list).

## 2026-11-24: Accounts step M8f built (documents in Postgres)

- **A third store behind the same contract.** `DocumentStore` (load, save, close) is now asynchronous, so `MemoryStore`, `SqliteStore` and the new `PostgresDocumentStore` all fit it. The server chooses by one setting: with `DATABASE_URL` the documents go to Postgres, without it to the SQLite file as before. The SQLite file still holds the owners of stage A (links), which are small and only used by the old flow.
- **One table, one statement per save.** `collab_document(name primary key, state bytea, updatedAt)`. A save is `INSERT ... ON CONFLICT DO UPDATE`, so the whole document is replaced atomically and a crash cannot leave half of one. Many saves at once end with one row (tested).
- **The table is defined in `packages/db`** (Prisma model and migration) so the database has a single place where its structure is written down and migrated, but the collab server reads and writes it with plain SQL through `pg` and does not depend on the Prisma client. At start the server checks the table is reachable (`check()`) and stops with a readable message ("is the database running, and has migrate:deploy been run?") instead of failing at the first save.
- **Moving an existing server:** run the migrations, then `pnpm --filter @sceneroom/collab-server migrate-documents` once (it copies the SQLite documents; documents already in Postgres are kept unless `--overwrite`), then set `DATABASE_URL`.
- **Tests (against the real Postgres):** the shared store tests (empty, overwrite, every byte value, an empty document, a 5 MB one, many saves at once) run for all three stores; a restart test closes the store and opens another; and a real collab server with real WebSocket clients saves a scene, is stopped, and a new server with a new connection to the database serves the same scene.
- **CI:** the quick-checks job now starts a Postgres 17 container (the same user, password and database as `docker-compose.yml`) and runs `migrate:deploy` before the tests. Before this step the job would have failed, because the accounts tests (M8a to M8e) need the database. The browser-test job needs no database: the account browser tests skip themselves when accounts are not set up.
- **Not done:** the file bytes (models, meshes) are still in a folder on the collab server (Cloudflare R2 comes with deployment, M9); old document versions are not kept.

## 2026-11-24: Selection locks built

- **Rules as agreed with the owner** (`COLLABORATION.md`, "Selection locks"): selecting an object holds it for everyone else; others cannot select it or change it, or anything inside it or containing it; it is let go on deselect, after 30 seconds without activity, on disconnect and on a scene-tab switch; ties go to the lower client number; viewers hold nothing and are never blocked; without a connection there are no holds.
- **The hold is the selection.** Each person's awareness record gets `holding`: the ids of their selection (checked on arrival: at most 100 ids of at most 100 characters). Every editor works out for itself, from everybody's records and the scene's `parentId` tree, which objects are blocked for it (`computeHolds`). No clocks are compared between computers: the idle timer runs in the holder's own editor, which then clears its selection and so its record.
- **A hold reaches up and down the hierarchy:** the held object, everything inside it, and everything it is inside of (moving or deleting a parent would move or delete the held object). Holding a roof blocks its house; holding the house blocks roof and door.
- **One check guards about 45 edit paths.** The scene store already refused edits to padlocked objects through `isEffectivelyLocked` and `editableIds`; both now also answer "locked" for objects held by someone else. Selection (`select`, `toggleSelect`, `setSelection`), visibility, the padlock toggle and reparenting take explicit ids, so each got its own check with a message. The tests found that the padlock toggle had been missed at first.
- **The name label is a plain DOM element, not drei's `Html`.** `Html` makes a React root for every label, and unmounting it while the scene updates made React log "Attempted to synchronously unmount a root while React was already rendering" and the label never appeared. The label is created in the canvas's parent and moved every frame by projecting the top of the object's box to the screen.
- **Enforcement is in the editors, not on the server** (a courtesy, as before); the merge rule of the shared document is the safety net. A modified client could ignore a hold.
- **Known limits:** Undo and Redo online take back only your own unchanged fields and can still touch an object someone else now holds. Paste (which puts new objects under a parent) does not check the parent. The old courtesy lock for Edit points, Paint and Bake is still there but is now almost never reached, because nobody else can select the object.
- **Existing browser tests changed:** two collab tests assumed a second person could select an object the first still had selected. They now let go first (and the edit-lock test checks that the second person is refused).
- **Tests:** 23 unit tests for the maths and the keeper (reach, ties both ways, idle with a fake clock, activity, viewers, no connection, destroy), 13 store tests (selection, every explicit-id action, nothing applies offline or as a viewer, a message that is not repeated), and two browser tests with two windows (select, see the name, be refused, let go; 30 seconds idle).

## 2026-11-24: Postgres tests skip when the database is off; docs and diagrams refreshed

- **Tests that need Postgres skip themselves, with a warning, when it is not reachable** (`shouldRunDatabaseTests`, `packages/db/src/testSupport.ts`; a copy in the collab server). Reason found while auditing: the pre-push hook runs `pnpm test`, and since step M8a many tests use the real Postgres, so a push from GitHub Desktop with Docker closed would have been blocked by a database that was simply off. It only asks the network (can something be reached at the address?), so a database that is up but has no tables (migrations not run) still fails loudly. **In CI (the `CI` variable is set) they are never skipped**: a missing database there is a failure (checked both ways: with Postgres stopped the tests skip and stay green; with `CI=1` they fail).
- **Docs and diagrams brought up to date** after steps M8d to M8f and the selection locks: root `README.md` (it still said "a 3D viewport only"), `CLAUDE.md` (layout and commands), `PLAN.md` (the status block is now short bullets, phases 6 to 9 are ticked where built and say what is not), `COLLABORATION.md` ("Built:" notes, status, risks), `ACCOUNTS.md`, `SETUP-ACCOUNTS.md` (how to start everything), `WHY-THESE-TOOLS.md` (a row for `pg`), the backend diagrams (architecture, sync flow, collab server, undo and locks, presence, sharing), `testing-flow.svg`, `dev-workflow.html` (the CI card), and the stack and app overviews. `architecture.html` (written on 13 Nov) now has an "Out of date" banner pointing to `whole-app.html` and `script-flow.html`; its text was not rewritten.
- **Still open for discussion (the owner, later): limits.** Sizes of messages, documents and files, per-person quotas, and rate limits on the share, invite, token and file routes (`COLLABORATION.md`, sections 9 and 14). The current values are in `TUNING.md`.

## 2026-11-24: Deployment (M9) prepared, not decided

- **Built and checked locally:** `GET /health` on the collab server and a Docker image for it (build from the repository root: `docker build -f apps/collab-server/Dockerfile -t sceneroom-collab .`). Run for real: the health route answers, an authorised upload works (401 without a token), the uploaded file is there after a container restart because the data lives on a volume (`/data`), and Docker reports the container healthy. The image is about 1.1 GB (it carries the whole workspace install); making it smaller is a later clean-up.
- **Researched, with sources in `docs/backend/DEPLOYMENT.md`** (prices and limits as of 2026-11-24, to be re-checked before paying): Fly.io has no free tier for new accounts (about 2 dollars a month for a small machine); Railway Hobby is 5 dollars a month including 5 dollars of usage; Render's free web services sleep after 15 idle minutes and drop WebSocket sessions, so they do not fit; a Hetzner VPS is about 5.5 to 6.5 euro a month but the cheapest plans may not be orderable; Neon's free plan has 1 GB and suspends compute after 5 idle minutes; Cloudflare R2 has 10 GB free with no egress fees; Vercel Hobby is non-commercial only.
- **The goal "everything runs on free hosting" cannot be met for the collab server**: no free always-on host for a WebSocket server was found. The rest (web app, database, files) can be free. This is flagged to the owner, who decides where it runs and the budget.
- **Open decisions (owner):** the host and budget, files on a volume or R2 (recommendation: a volume first), an address, the limits (already postponed to a talk of their own), and whether sign-in is open or invite-only.

## 2026-11-25: Deployment: free host that sleeps, open sign-in, files in a bucket

- **The owner's answers:** the collab server on a **free host that sleeps**; sign-in **open to anyone with GitHub**. Asked about files: "are there any alternatives, like AWS?" (answered in `DEPLOYMENT.md`, section 4: R2, B2 and AWS S3 all work with the same code; R2 recommended).
- **A free sleeping host forces three things** (found by reading Render's free-tier docs, which say the filesystem is ephemeral and no persistent disk is available): **documents in Postgres** (already built, M8f), **files in an S3-compatible bucket** (built now), and **no share-link routes** (their owners are in the SQLite file; after a restart a cancelled link would work again), so `LINK_SHARING=false` switches them off.
- **`S3FileStore` with `aws4fetch`, not the AWS SDK.** Four calls are needed (put, head, get, list); `aws4fetch` is 65 KB with no dependencies and is what Cloudflare's R2 documentation shows. It speaks to R2, B2 and AWS S3. The collab server stays in the middle of every upload and download (token, role, hash, size, quota), so a bucket is only where bytes rest; direct uploads with presigned addresses would skip the hash check and are not used. A project's total size comes from listing its prefix, remembered for a minute.
- **Checked:** 7 unit tests against a fake S3 that insists every request is signed; and end to end in a container against an S3-compatible test server (upload, repeated upload, wrong bytes refused with 400, a new container with an empty disk downloads the file). MinIO's official images now need a login and were not usable, so the end-to-end used another test server that does not verify signatures. **Real R2, B2 or S3 is not verified**: `pnpm --filter @sceneroom/collab-server check-files` does it with the real keys.
- **Sleeping, honestly:** the first visitor after 15 idle minutes waits up to about a minute; connections are dropped at each sleep and work is merged when the server is back. The editor says "Waking the server…" after 8 seconds of trying.
- **Not decided:** the bucket provider, whether Render is the free host (Cloud Run needs one instance and a card; Oracle's free VM is always on but often unobtainable), an address, and the limits (postponed by the owner).

## 2026-11-25: Deployment choices made: Render (free) and Backblaze B2

- **The owner chose Backblaze B2 for the big files and Render's free web service for the collab server** (after reading the comparison in `DEPLOYMENT.md`). Open sign-in with GitHub, chosen earlier the same day, stays. Neon and Vercel were already the plan.
- **B2 settings** (read from Backblaze's S3 documentation, to be confirmed against the bucket's own page): the endpoint is `https://s3.<region>.backblazeb2.com` (for example `s3.us-west-004.backblazeb2.com`), the region is the name in it (not `auto` as with R2), a **new** bucket is needed (buckets from before May 2020 do not work with the S3 API), and a key limited to the one bucket with Read and Write is used (never the master key). Path-style addresses, which `S3FileStore` uses, are documented as supported.
- **Added `render.yaml`** (a draft Render Blueprint at the repository root, secrets marked `sync: false`) and **`docs/dev/SETUP-DEPLOYMENT.md`**, a step-by-step guide to the accounts and where each secret goes. Render's fields were matched against its Blueprint reference and examples found by search; `sync: false` and whether a free web service needs a card are not confirmed (reports differ), so the guide says to check them on the page.
- **Still open:** an address (domain, optional), the limits, and the real checks: `check-files` against the real bucket, Render's wake-up time for our image, and the two-device test.
- **Regions (owner's users are in India), 2026-11-25:** Render Singapore, Neon Singapore, Backblaze EU Central (it has no Asian region; files are fetched once per browser and kept, live editing goes through Singapore). R2's Asia-Pacific location is the fallback. `render.yaml` has `region: singapore` (to be confirmed against Render's Blueprint reference).

## 2026-11-25: Neon database set up

- **Project `sceneroom`, region AWS Singapore (`ap-southeast-1`), free plan.** The three migrations were applied with `pnpm --filter @sceneroom/db migrate:remote` (the direct address from the git-ignored `packages/db/.env.remote`). Both the direct and the pooled address connect with `pg` (the driver the Prisma adapter and the collab server use) and the collab server's `PostgresDocumentStore` saved and read a row. Neon's strings end with `channel_binding=require`, which `pg` accepts.
- **DNS:** the owner's router and ISP DNS could not resolve Neon's host names (public DNS could), so the Mac's DNS servers were set to `1.1.1.1` and `8.8.8.8`. This only affected commands run from the owner's computer; Render and Vercel are not affected. Recorded in `SETUP-DEPLOYMENT.md`.
- **A `pg` warning to remember:** `pg` 8 treats `sslmode=require` as `verify-full` (stricter) and warns that pg 9 will change it to the standard meaning; to keep today's strictness after an upgrade, check the `pg` release notes before moving to version 9.
- **Not yet done on Neon:** nothing else; the Neon free plan suspends compute after 5 idle minutes, so the first request after a pause is a little slower.

## 2026-11-25: The build generates the Prisma client (Vercel deploy failure)

- **What failed:** a Vercel deployment stopped with `Module not found: Can't resolve './generated/client'`. Vercel restored its cache, `pnpm install` answered "already up to date" in 20 ms and so ran no `postinstall`, and the generated client (git-ignored) was not there. The deployment before it had passed because that one still ran the install scripts.
- **Fix:** `packages/db` has a `build` script (`prisma generate`), which Turborepo runs before the web build (`dependsOn: ["^build"]`). `packages/db/turbo.json` declares `src/generated/**` as its output, so a cached run puts the files back. `postinstall` stays for fresh clones and tests.
- **Checked:** reproduced the same three errors in a fresh clone (generated files removed, install answering "already up to date"); with the fix the build passes, both on a cache miss and on a cache hit with the files removed first.

## 2026-11-25: Deployed

- **Live:** web app `https://sceneroom.vercel.app` (Vercel), collab server `https://sceneroom-collab.onrender.com` (Render free, from `render.yaml` by Blueprint, `main` branch), Neon (Singapore), Backblaze B2 (EU Central).
- **Checked from outside:** collab server health, share routes off, files refused without a token, CORS only for the web app, WebSocket upgrade; its log shows Postgres, the bucket and link sharing off. Web app: accounts on (`/api/me` 401 signed out), GitHub sign-in with the live callback, a database query answered, the collab address built into the page.
- **Learned:** `sync: false` in `render.yaml` works (Render asked for the values). GitHub allows several redirect addresses per OAuth app, so one app serves local and live. Vercel: `NEXT_PUBLIC_*` must be "Config", and needs a Production redeploy.
- **Not checked yet:** a real sign-in, sharing and an invitation between two devices, an upload through the live server, wake-up time after sleep. Vercel functions run in `iad1` (US), far from the database.
- **Security follow-up:** a bucket application key was shown in a chat; it must be replaced (the key reaches only that bucket).

## 2026-11-25: Vercel functions moved to Singapore

- The functions ran in the default US region (`iad1`) while the database is in Singapore, so every query crossed the world. The owner changed Settings, Functions, Function Region to `sin1` and redeployed.
- **Measured from India, signed out, warm:** a request with one database query went from about 0.55 to 0.62 s to about 0.31 to 0.35 s; a static page takes about 0.23 to 0.28 s, so the database part is now well under 0.1 s. The first request after a pause was about 1.5 to 5 s before and 2.7 s in the one sample after. Signed-in requests ask several queries, so they gain more, but they were not measured.

## 2026-11-26: Other people's changes: no vanishing, and smooth movement

- **Reported:** while multiplayer worked, an object another person changed disappeared for a while on the other screen and came back with the change.
- **Cause (reproduced):** a change that makes a new file (moving points in edit mode, painting, baking) arrives as a new file id; the receiver switched to it at once and drew nothing until the file had downloaded. With the receiver's downloads delayed by 2 s the object was gone for about 5 s (71 empty frames); locally files arrive at once, which hid it. A plain move or turn did not make the object vanish in tests (development and production builds, software renderer and the Mac's GPU).
- **Fix:** the shape on screen stays until the new mesh has been read (`NodeGeometry` in `SceneNodes.tsx`, one component for shapes and meshes so a shape turned into a mesh also keeps showing); it is marked as a stand-in so edit mode waits for the real one. Painted pictures keep the previous one while a new one loads (`useMapTexture`). Still true: an object that has just appeared has nothing older to show.
- **Also found and fixed:** every remote change rebuilt the object's shape (and would regrow a plant or character), even a move, because all its parts were new objects. `shareUnchanged` now keeps each unchanged field of a changed object.
- **Smooth movement (asked by the owner):** when someone else moves, turns or resizes an object it glides there in 250 ms with an ease-out (`collab/remoteGlide.ts`, one step per frame, quaternion turn). The scene data is updated at once; only the picture glides. No glide for new objects, a new parent, or your own changes.
- **Tests:** unit tests for the glide and the field sharing; two browser tests (the cube is drawn on the way and arrives exactly; the object stays on screen while a delayed file downloads).

## 2026-11-30: Claude Code subagents for planning, review and tests

- **Chosen (asked by the owner):** three helpers in `.claude/agents/`, matching model to the cost of a mistake: `architect` (Opus, high effort; first set to Fable, then changed to Opus on 2026-12-02 at the owner's request), `reviewer` (Opus, high effort), `tester` (Sonnet, medium effort). The main chat writes the application code, because it has the discussion.
- **Not added:** a debugger or refactoring helper on a weaker model. Finding the cause of a bug is often the hardest job; add helpers when a need shows up.
- **Limits:** the reviewer has no edit tools, but it has a shell to run checks, so "read only" there is an instruction and not a block. "Documents only" (architect) and "tests only" (tester) are instructions too. The architect has `Bash` for reading and searching the code only; without it a helper may be unable to search.
- **Reviewed 2026-12-02:** the reviewer checked these files and found six problems, all fixed: pnpm ran on the wrong Node (Node 24 first on the PATH now), the architect could not search, descriptions invited unasked runs ("Only when the owner asks" added), the reviewer's no-write rule clashed with the type-check, a private plan could be listed in the public docs index, and the account-test skip note was incomplete.
- **Stack map not changed:** subagents are a way of working, not part of the app, so they are not on `docs/diagrams/overview/stack-map.svg`.
- **Cost:** each run starts with fresh context and uses extra usage; Fable, the strongest model, may need paid usage credits (from the Claude Code model documentation); set `model: fable` in `architect.md` to use it again.

## 2026-12-02: A login page before the home screen

- **Asked by the owner:** show a login page before home, GitHub only for now; Google or another platform may come later.
- **Chosen:** a **skippable** page ("Continue without an account"), because SceneRoom is local-first and accounts are an extra. Remembered until the browser closes (session cookie). Signed-out online-project links go through `/login?next=` first; sign-out returns to `/login`; `/invite/*` keeps its own page. Page: logo, name and a card; no tagline, no help line.
- **A front door, not a lock:** the gate is `proxy.ts` (cookie check, no database). Every server route keeps its own sign-in and role check; a browser test proves 401 with only the guest cookie. A hard wall may come later.
- **Provider-neutral from the start:** one registry (`auth/providers.ts`), settings as optional all-or-nothing pairs (at least one provider), Better Auth set-up built from it, neutral error wording. The database already allowed several methods, so Google needs no migration. **Linking policy written down:** `trustedProviders: []`, so a second provider links to an existing person only when both emails are verified, else `account_not_linked`.
- **Emergency switch:** `LOGIN_PAGE=off` plus a Vercel Redeploy (settings apply only to new deployments).
- **Return addresses are never trusted:** only `/` and `/p/<id>` (with `online=account` and `scene=<id>`) are accepted. Better Auth's own origin check is a second wall; it is switched off under `NODE_ENV=test`, so that is tested in a browser against the real dev server.
- **Cost accepted:** `/` becomes a function call on Vercel (the proxy). Watch the usage page.
- **Later:** gate tests in GitHub CI; the editor's "Link not accepted" signed-out state; a "warn on paint + one-click Unwrap" idea is separate.

## 2026-12-02: Secret scan, Git rules and CI hardening (branch `chore/harden-secrets-and-ci`)

- **Why:** the repository is public and live, and the only protection against a leaked secret was the `.gitignore`. Part of the plan for a reusable Claude Code kit (kept outside this repository).
- **Secret scan, in layers:** `gitleaks` 8.30.1 with `.gitleaks.toml` (default rules, an allowlist for the made-up test secret in `*.test.ts` and `e2e/`, narrow custom rules for database addresses with a password, signing passwords and machine paths with a user name, and a harmless canary string). It runs in `.husky/pre-commit` (staged changes), `.husky/commit-msg` (the message) and `.husky/pre-push` (the commits that leave this computer), and in CI over the whole history. The hooks fail when gitleaks is missing. A local list of private words (`~/.config/catkit/private-words.toml`) is scanned too when it exists; it is never in the repository.
- **Checked on this repository:** the first scan of all 156 commits found 10 hits, all the same made-up test secret in test files, no real secrets. With the allowlist the whole history is clean. Fake leaks built at run time (a token, a private key, a database address with a password, a machine path) are caught by the config, and clean files pass; each hook was tested with a leak and without.
- **Git rules:** `scripts/git-rules.mjs` (no dependencies, 9 tests, `pnpm test:scripts`) checks branch names (`feat/`, `fix/`, `docs/`, `refactor/`, `chore/`) and commit messages (`type(scope): title`, a body for feat, fix, refactor, perf and revert, no `Co-Authored-By`). It reads the scope list from "Project facts" in `CLAUDE.md`. `.husky/pre-commit` refuses commits on `main`. CI checks only commits after `commit-format-from` and gives branches that start with `feature/` a warning, so older work is not blocked.
- **CI:** new jobs `secrets`, `dependency-review` (pull requests) and `pr-checks` (pull requests), and one job `ci-required` that depends on all of them, so the branch rule on `main` needs only that one name. Every action is pinned to a full commit (checkout 7.0.1, setup-node 7.2.0, upload-artifact 4.6.2, dependency-review 5.0.1) and `persist-credentials` is off. `.github/dependabot.yml` updates the pins and npm packages weekly.
- **Claude:** `.claude/settings.json` denies reading `.env` files, keys and `~/.ssh`, and denies `git push`, `git reset --hard`, `git clean`, `git branch -D` and `sudo`; `git commit`, `git merge` and `rm -rf` ask first.
- **Not done yet (by the owner, in GitHub):** push protection and Dependabot alerts on, the ruleset on `main` with `ci-required` (switch on after the first green CI run), noreply commit email, spending caps. Not verified: that GitHub Desktop runs the `pre-push` hook (only commit hooks are documented) and the first run of the new jobs on GitHub.

## 2026-12-03: Account and login browser tests in GitHub CI

- **Gap:** the browser job had no database, so every account and login-gate test skipped there and the check stayed green.
- **Chosen:** the job gets a throwaway Postgres (as `verify` has) and made-up settings; the sign-in secret is generated in each run, so nothing is added to the repository's secrets and the real GitHub is never reached. The login tests run once with accounts off (the fresh-clone case), then the whole suite with accounts on.
- **No silent skip:** with `E2E_REQUIRE_ACCOUNTS=1` an account test fails when accounts are off.
- **Test collab server:** `playwright.config.ts` gives it an empty `DATABASE_URL`, so it stays on in-memory SQLite.
- **Cost:** the job gets longer (limit raised from 25 to 30 minutes, then to 40 after the first run took about 22 minutes for the tests alone); Actions is free for public repositories.
- **First run (2026-12-07):** two tests failed only on GitHub's slow machine. The account test waited the usual 15 seconds for a window to connect; it now waits up to 45 seconds and the test may take 4 minutes (`expectStatus` in `accountsSupport.ts`). The "stays on screen while downloading" test failed on one dark frame; it now fails only when more than 15% of the frames are dark (the original bug was most of them). Neither was reproduced locally, so the cause (a slow machine) is a likely reading, not a proved one.

## 2026-12-08: Voice calls between members (branch `feat/voice-call`)

- **Asked by the owner:** talk to the other people in an online project while editing.
- **Chosen: a direct browser-to-browser mesh (WebRTC)**, not a media server. Free, no new service or secret, nothing recorded
  or routed through our hosts, and it shows how calls work. The code sits behind `VoiceEngine` so a media server could replace it.
  **Rejected:** LiveKit cloud (free plan read 2026-12-08: 5,000 participant minutes and 50 GB a month, a hard cap, 100 at once)
  for now; it is the route for calls bigger than the mesh allows.
- **Who:** every member (any role) may join, speak and listen; share-link guests (no account) cannot. One tab per person.
- **Limits:** 6 people by default (`VOICE_MAX_PEOPLE`, 2 to 12), because a mesh has N-1 uploads each. The other numbers are proposals
  to settle with the owner's other limits (see `TUNING.md`).
- **Privacy:** the microphone opens only after the Join click; a line in the voice panel, shown before Join, says the others see your IP address and that
  nothing is recorded. A screen reader is not told "X is talking" (the list says so). No first-time pop-up.
- **STUN only, no TURN:** Cloudflare's free STUN by default (changeable). A `turn:` address is refused because a relay would carry
  audio through a server we pay for. Cost: people on strict networks cannot connect and see a plain message.
- **Signalling:** Hocuspocus stateless messages on a separate connection to `project:<id>` (an empty document that is never saved);
  the server relays each message to exactly one person and keeps the call list in memory. A lost connection ends the call; no auto-rejoin.
- **Fixed first, in this branch:** the collab server now re-reads membership from Postgres at connect (and for file requests, cached
  5 s), so a removed member's old token no longer works and a demoted member is read-only. Without it a removed member could still
  join a call. If `DATABASE_URL` is not set (SQLite runs, the browser tests) the check is off.
- **Found by the browser test:** the Voice button showed for a person the server had refused; it is now hidden when the link is refused.
- **Not verified:** real audio, other networks and browsers (checklist in `docs/backend/VOICE.md`).

## 2026-12-09: How long the answering side of a voice link waits (branch `feat/voice-call`)

- **Problem found in review:** the person who joins later offers and retries a broken link twice (after 2 s and 6 s, each with
  a 20 s wait). The person already there answers and gave up after one 20 s wait, so it showed "could not connect" while the
  offerer was still trying.
- **Chosen:** the answering side waits `ANSWERER_WAIT_MS` = 20 s + 2 s + 6 s + 4 s (32 s) after each offer from the offerer. Only the
  first three offers (`MAX_OFFER_REARMS`: the first offer and the two restarts) start the wait again, so a peer that keeps
  sending offers cannot hold a link on "connecting". A failed link stays failed.
- **Rejected:** starting a plain 20 s wait again at each offer (first attempt): the offerer's next restart can come 28 s after its
  last offer (a failure reported just before the first restart replaces its 2 s wait with the 6 s one), so the answering side still gave up early. A first version used 20 s + 6 s + 4 s (30 s); review showed the real worst gap is 28 s, so the margin was 2 s, and the wait is now worked out from the sum of both restart waits. Also rejected: letting a failed link go back to connected (more
  states to show and test; the case is rare).
- **How it was checked:** clock-driven tests in `peerLink.test.ts`, each run against the matching broken version.

## 2026-12-09: Who may open a collab connection (branch `fix/collab-origin-check`)

- **Chosen:** the collab server checks the web address (`Origin`) of every WebSocket upgrade against `ALLOWED_ORIGINS` and
  refuses others with 403. A request with no address is refused too: only the editor in a browser needs this connection, and
  the browser always sends one. One signed-in person may hold at most `MAX_CONNECTIONS_PER_USER` (10) connections. Each
  connection gets its own id and its place is reserved in the same step as the check (so connections that arrive together
  cannot all pass); a reservation whose connection never opens runs out after 30 s (a connection that opens after
  its reservation ran out takes its place again, unless it has already closed); a person who is at the limit is refused
  before the database is asked. The connect-time membership check uses
  the 5 s cache of `cachedMemberLookup`; a removal, a role change or a project deletion through the app drops the cached
  answers (a person's, or the whole project's), and an answer that was asked for before that is not kept. `ALLOWED_ORIGINS`
  is checked at start: an entry not written as a browser sends it, or an empty list, stops the server.
- **Why:** a browser does not apply CORS to a WebSocket, so without the check any website could open a connection for its
  visitor. The cap and the cache keep a script from costing the database two queries per connection.
- **Rejected:** a cap per IP address (shared addresses such as offices and phone networks, and the real address is behind
  the host's proxy; revisit after the host is fixed). Allowing a missing address (a script can send any address anyway, and
  no test or tool of ours needs it). Counting the cap per browser socket (a tab holds one or two, so 10 connections is about
  five tabs).
- **Known limits:** share-link guests (no person in the token) are not counted by the cap. A place stays reserved for up to
  30 s when the connection closes during the check or its document fails to load. The 5 s cache means a removal made
  without the app's disconnect call (no `COLLAB_ADMIN_URL`, or the call failed) is felt up to 5 s late; a person removed and
  invited again within 5 s is refused once. Accepted: the database change is what decides, and the window is short.
  Questions about the same person that arrive together share one database query.
- **Found in review and fixed:** the first version counted a connection by socket and document name (one socket can open the
  same document many times) and added it to the count only after the document had loaded; the cache was not cleared when a
  project was deleted, and an old database answer could be stored after a removal.
- **How it was checked:** `connectionRules.test.ts`, `connectionCap.test.ts`, `originCheck.test.ts`, and the cases in
  `admin.test.ts` and `memberLookup.test.ts`; each rule was removed in turn and a test failed. The existing collab-server
  tests now send an `Origin` like a browser.

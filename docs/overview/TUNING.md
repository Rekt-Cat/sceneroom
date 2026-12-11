# Things you can tune yourself

A list of settings you can change by editing a number or a colour, and exactly where. Nothing here needs new knowledge:
change the value, save the file, and look at the browser.

## How to try a change

1. Start the app: `pnpm dev` from the repo root, then open http://localhost:3000.
2. Edit the value in the file named below and save.
3. The browser updates by itself (Next.js "Fast Refresh"). If the 3D view looks stuck, reload the page.
4. Happy? Commit it. Not happy? In GitHub Desktop, right-click the file and choose **Discard Changes**, or ask Claude to revert it.

Colours are written as hex codes like `"#5cc4e0"`. Search for "hex color picker" to find one you like.
Numbers in `[x, y, z]` are positions: x is left/right, y is up/down, z is toward/away from you.

## The 3D viewport

All of these live in one file: `apps/web/src/components/viewport/Viewport.tsx`.

### Camera and background

| What              | Setting                                      | Our value   | What it does                                                                                                                                                                 |
| ----------------- | -------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Starting position | `<Canvas camera={{ position: [x, y, z] }}>`  | `[5, 4, 7]` | Where the camera starts. Bigger numbers start further away.                                                                                                                  |
| Field of view     | `<Canvas camera={{ fov }}>`                  | `50`        | How wide the camera sees, in degrees. Smaller zooms in and flattens the view, larger looks wide-angle.                                                                       |
| Background colour | `<color attach="background" args={["..."]}>` | `"#14191d"` | The colour behind the scene. Keep it equal to the `bg-[#14191d]` in `apps/web/src/components/viewport/EditorShell.tsx`, so there is no colour flash while the 3D view loads. |

### Camera controls (how dragging feels)

Our mouse mapping (`mouseButtons` in `Viewport.tsx`): **left-drag pans** the camera and **right-drag rotates** it. Holding **Shift**
swaps the two, so Shift + left-drag rotates and Shift + right-drag pans. That swap comes from the library. You can press or release
Shift in the middle of a drag and the camera switches live (`CameraModifierSwitch.tsx`). **Ctrl or Cmd + left-drag draws a selection box**
(see below), not a camera move. Scroll zooms. The middle button does nothing. To go back to the library default (left rotates, right pans, middle zooms), delete the `mouseButtons` line.
The settings below are on `<OrbitControls ... />`.

| Setting         | Our value | Library default | What it does                                                                                          |
| --------------- | --------- | --------------- | ----------------------------------------------------------------------------------------------------- |
| `rotateSpeed`   | `1.25`    | `1`             | How far the view turns per mouse movement. Higher is faster.                                          |
| `zoomSpeed`     | not set   | `1`             | Scroll-wheel zoom speed.                                                                              |
| `panSpeed`      | not set   | `1`             | Pan speed.                                                                                            |
| `enableDamping` | `false`   | `false`         | Smoothing. On means the camera keeps gliding after you stop. We first turned it on and it felt laggy. |
| `dampingFactor` | not set   | `0.05`          | Only matters when damping is on. Higher (try `0.2`) means less glide.                                 |
| `minDistance`   | not set   | `0`             | Closest the camera may get to the middle. Try `2` to stop zooming inside objects.                     |
| `maxDistance`   | not set   | `Infinity`      | Furthest the camera may get. Try `60`.                                                                |
| `maxPolarAngle` | not set   | `Math.PI`       | How far the camera may tilt down. `Math.PI / 2` stops it going under the ground.                      |
| `autoRotate`    | not set   | `false`         | Set to `true` to spin the view by itself. `autoRotateSpeed` (default `2`) sets how fast.              |

### Lights

| What                | Setting                        | Our value   | What it does                                                                                          |
| ------------------- | ------------------------------ | ----------- | ----------------------------------------------------------------------------------------------------- |
| Fill light          | `<ambientLight intensity>`     | `0.6`       | Light that hits everything equally. Raise it to brighten the sides that face away from the sun light. |
| Sun light strength  | `<directionalLight intensity>` | `1.6`       | How strong the main light is.                                                                         |
| Sun light direction | `<directionalLight position>`  | `[5, 8, 4]` | The light shines from this point toward the middle. Move it to change where the highlight falls.      |

### The scene objects (cube and others)

Objects are no longer written in `Viewport.tsx`. They come from the scene store.

| What                     | Setting                                              | Our value              | What it does                                                                                                  |
| ------------------------ | ---------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Starting object          | `createInitialScene()` in `src/store/sceneStore.ts`  | one cube               | Which objects exist when the page loads.                                                                      |
| New object colour        | `DEFAULT_COLOR` in `packages/shared/src/sceneOps.ts` | `"#5cc4e0"`            | Colour given to every new object.                                                                             |
| New object start spot    | `createNode` in `packages/shared/src/sceneOps.ts`    | position `[0, 0.5, 0]` | `y` is half the height, so a 1-unit object rests on the grid.                                                 |
| Selection outline colour | `OUTLINE_COLOR` in `SceneNodes.tsx`                  | `"#ffb020"`            | Colour of the outline around the selected object.                                                             |
| Selection outline width  | `OUTLINE_THICKNESS` in `SceneNodes.tsx`              | `3`                    | Outline width in screen pixels (the outline is drawn with `screenspace` off, so it does not scale with zoom). |

### Gizmo, snapping and shortcuts

Files: `apps/web/src/components/viewport/SelectionGizmo.tsx` (snap steps), `useEditorShortcuts.ts` (keys), `gizmoGuard.ts`.

| What                | Setting                                                | Our value     | What it does                                                                                                                      |
| ------------------- | ------------------------------------------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Move snap step      | `SNAP.translate`                                       | `0.5`         | Distance in world units that Move jumps by while Snap is on.                                                                      |
| Rotate snap step    | `SNAP.rotateDegrees`                                   | `15`          | Degrees that Rotate jumps by while Snap is on.                                                                                    |
| Scale snap step     | `SNAP.scale`                                           | `0.1`         | Amount that Scale jumps by while Snap is on.                                                                                      |
| Snap on at start    | `snapEnabled` in `sceneStore.ts`                       | `false`       | Whether snapping is on when the page loads. Off = smooth. Toggle with the toolbar button or X; holding Shift flips it while held. |
| Starting gizmo      | `transformMode` in `sceneStore.ts`                     | `"translate"` | Which handles show first.                                                                                                         |
| Shortcut keys       | `MODE_KEYS` in `packages/shared/src/transformTools.ts` | W / E / R     | Move / Rotate / Scale. X toggles snap and Escape clears the selection (in `useEditorShortcuts.ts`).                               |
| Ignore-click window | `IGNORE_EMPTY_CLICK_MS` in `gizmoGuard.ts`             | `300`         | After using a handle, a click on empty space does not clear the selection for this many milliseconds.                             |

### Adding, duplicating and deleting objects

| What              | Setting                                                  | Our value   | What it does                                                                               |
| ----------------- | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| Duplicate offset  | `DUPLICATE_OFFSET` in `src/store/sceneStore.ts`          | `[1, 0, 0]` | How far (x, y, z) a duplicate is placed from the original, so it does not overlap.         |
| Shortcuts         | `useEditorShortcuts.ts`                                  | see below   | Delete or Backspace deletes, Ctrl/Cmd + D duplicates (both only when not typing in a box). |
| Name length limit | `NODE_NAME_MAX_LENGTH` in `packages/shared/src/scene.ts` | `100`       | Longest allowed object name; longer or empty names are rejected.                           |

### Selecting several objects

| What              | Setting                                                               | Our value | What it does                                                                                            |
| ----------------- | --------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| Selection box     | Ctrl (Windows) or Cmd (Mac) + left-drag, in `BoxSelectController.tsx` | -         | Selects every object whose outline touches the box. Hold Shift when you let go to add to the selection. |
| Smallest box      | `MIN_BOX_SIZE_PX` in `BoxSelectController.tsx`                        | `4`       | A drag shorter than this many pixels counts as a click, not a box.                                      |
| Add or remove one | Shift + click on an object (`SceneNodes.tsx`)                         | -         | Adds the object to the selection, or removes it if it was already selected.                             |
| Box colours       | `border-sky-400 bg-sky-400/15` in `BoxSelectOverlay.tsx`              | sky blue  | Outline and fill of the box while you drag.                                                             |

With several objects selected, one gizmo appears in the middle of the group and moves, rotates or scales all of them. The panel shows
only a count and Duplicate / Delete (no per-object details).

### The grid

| Setting            | Our value   | Library default | What it does                                                      |
| ------------------ | ----------- | --------------- | ----------------------------------------------------------------- |
| `cellSize`         | `1`         | `0.5`           | Size of the small squares.                                        |
| `sectionSize`      | `5`         | `1`             | Size of the bigger squares drawn with thicker lines.              |
| `cellColor`        | `"#2c3b44"` | black           | Colour of the small lines.                                        |
| `sectionColor`     | `"#5a6a75"` | black           | Colour of the bigger lines.                                       |
| `cellThickness`    | not set     | `0.5`           | Thickness of the small lines.                                     |
| `sectionThickness` | not set     | `1`             | Thickness of the bigger lines.                                    |
| `fadeDistance`     | `45`        | `100`           | How far from the camera the grid fades out. Smaller fades sooner. |
| `fadeStrength`     | `1.5`       | `1`             | How sharply it fades. Higher means a quicker fade.                |
| `infiniteGrid`     | `true`      | `false`         | `true` makes the grid appear to go on forever.                    |

### The FPS counter

`<Stats />` in `Viewport.tsx` shows frames per second in the corner. Delete that line to hide it. Higher FPS is smoother;
a steady 60 is the usual target on most screens.

## Editor look (panels, colours, sizes)

| What                   | Where                                                                     | Our value                              | What it does                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Scroll bars            | the `*` rule at the end of `globals.css`                                  | thin, thumb `#343d48`, track `#14181d` | Scroll bar width and colour for every panel.                                                                                  |
| Panel and text colours | the `@theme` block in `apps/web/src/app/globals.css`                      | `--color-ed-*`                         | Every editor colour. Use as `bg-ed-panel`, `text-ed-text-2`, `border-ed-line`. Change a value here and it changes everywhere. |
| Selected colour        | `--color-ed-select` in `globals.css`, `OUTLINE_COLOR` in `SceneNodes.tsx` | amber `#ffb020`                        | The highlight in the list. Keep it equal to the outline in 3D so the two read as the same thing.                              |
| Action colour          | `--color-ed-accent` in `globals.css`                                      | indigo `#5667e8`                       | Primary buttons, active tool, focus ring.                                                                                     |
| Axis colours           | `--color-ed-x`, `-y`, `-z` in `globals.css`                               | red, green, blue                       | Reserved for the X, Y, Z axes (used by the Inspector fields when they arrive).                                                |
| Left panel width       | `w-72` in `HierarchyPanel.tsx`                                            | `18rem` (288px)                        | Width of the Scene list. If you change it, also change `left-[300px]` in `Viewport.tsx` (the FPS counter).                    |
| Right panel width      | `w-76` in `InspectorPanel.tsx`                                            | `19rem` (304px)                        | Width of the Inspector.                                                                                                       |
| FPS counter position   | `className` on `<Stats>` in `Viewport.tsx`                                | `top-[60px]! left-[300px]!`            | Pixels from the window corner: panel width + 12 across, top bar (48) + 12 down.                                               |
| Number keys            | `useEditorShortcuts.ts`                                                   | `1` to `5`                             | Add Cube, Sphere, Cylinder, Plane, Cone (same order as the Add menu). `/` focuses the search box.                             |

## Resizable panels and dragging values

| What                     | Setting                                                | Our value                                     | What it does                                                                                                            |
| ------------------------ | ------------------------------------------------------ | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Scene panel width        | `LEFT_PANEL_LIMITS` in `packages/shared/src/layout.ts` | min `220`, max `480`, start `288`             | Drag the edge of the panel to resize it. Double-click the edge to go back to the start width.                           |
| Inspector panel width    | `RIGHT_PANEL_LIMITS` in `layout.ts`                    | min `280`, max `520`, start `304`             | Same for the right panel.                                                                                               |
| Smallest 3D view         | `MIN_VIEWPORT_WIDTH` in `layout.ts`                    | `360`                                         | The panels cannot be dragged so wide that the 3D view gets narrower than this.                                          |
| Resize with the keyboard | `KEY_STEP_PX` in `PanelResizer.tsx`                    | `16` (Shift: 4 times that)                    | Focus the edge (Tab) and press the left or right arrow.                                                                 |
| Remembered widths        | `STORAGE_KEY` in `apps/web/src/store/layoutStore.ts`   | `sceneroom.layout.v1`                         | Widths are saved in this browser. Clear that key in the browser tools to forget them.                                   |
| Drag speed of X / Y / Z  | `perPixel` in `ROWS` in `InspectorFields.tsx`          | position `0.02`, rotation `0.5`, scale `0.01` | How much the value changes per pixel when you drag an axis letter. Hold Shift for 10 times more, Alt for 10 times less. |

## Right-click menu, copy / cut / paste and selecting in the list

| What                       | Setting                                                      | Our value                       | What it does                                                                                                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Right-click or drag        | `CLICK_MOVE_LIMIT_PX` in `ViewportContextMenuController.tsx` | `4` pixels                      | A right-button press that moves more than this is a camera rotate, not a click, so no menu opens.                                                                                                                                                                          |
| Where a copy lands         | `DUPLICATE_OFFSET` in `apps/web/src/store/sceneStore.ts`     | `[1, 0, 0]`                     | A pasted COPY is placed this far from the original; each further paste one more step. A paste of a CUT does not move the objects by this (it only moves them to the new parent).                                                                                           |
| Copy, cut, paste keys      | `useEditorShortcuts.ts`                                      | Ctrl/Cmd + C, X, V; + Shift + V | C copies, X cuts (marks), V pastes INSIDE the single selected object (nothing selected: top level; the selected object is what was copied: beside it), Shift + V pastes BESIDE the selected object. Escape cancels a cut. Not while typing in a box or with text selected. |
| Menu items                 | `items` in `ContextMenu.tsx`                                 | -                               | Cut, Copy, Paste (reads Paste into "name" when it goes inside), Paste beside, Paste at top level, Duplicate, Rename, Hide / Show, Lock / Unlock, Reset transform, Delete. Add or remove a line there.                                                                      |
| Selecting rows in the list | `selectRow` in `HierarchyPanel.tsx`                          | -                               | Click: one row. Shift + click: every row between the last one clicked and this one. Ctrl/Cmd + click: add or remove one row. Ctrl/Cmd + Shift + click: add the range.                                                                                                      |

## Linked scale

| What          | Setting                                              | Our value | What it does                                                                                                                                                                                                    |
| ------------- | ---------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Starts linked | `scaleLinked` in `apps/web/src/store/layoutStore.ts` | `true`    | The link switch next to "Scale" in the Inspector. Linked: changing X, Y or Z scales all three by the same factor, keeping the proportions. Unlinked: only that value changes. Set to `false` to start unlinked. |

The switch is a setting of the screen, not of the object: it stays as you left it when you select another object, and is not saved when the page is reloaded. It affects typing, the arrow keys and dragging an axis letter. The gizmo's own scale handles and the Reset button are not affected.

## Saving in the browser (autosave)

| What                  | Setting                                                          | Our value                      | What it does                                                                                           |
| --------------------- | ---------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Wait before saving    | `AUTOSAVE_DEBOUNCE_MS` in `apps/web/src/persistence/autosave.ts` | `500` ms                       | How long after your last change the scene is written. A drag makes many changes; they become one save. |
| Database name         | `DB_NAME` in `persistence/idb.ts`                                | `sceneroom`                    | The browser database that holds the scene and the imported files. Change it to start with a clean one. |
| Scene and backup keys | `SCENE_KEY`, `BACKUP_KEY` in `persistence/sceneRepository.ts`    | `current`, `unreadable-backup` | Where the scene is stored, and where unreadable saved data is copied before it could be overwritten.   |

To clear everything that is saved (start from the one starting cube): in Chrome open the developer tools (Cmd+Option+I), go to **Application**, then **IndexedDB**, right-click `sceneroom` and choose **Delete database**, then reload.

## Importing models

| What                 | Setting                                                         | Our value                 | What it does                                                                                                                     |
| -------------------- | --------------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Largest file         | `MAX_MODEL_BYTES` in `packages/shared/src/assets.ts`            | `50 MB`                   | Bigger files are refused with a message that shows both sizes.                                                                   |
| Most triangles       | `MAX_MODEL_TRIANGLES` in `assets.ts`                            | `500,000`                 | A model with more triangles is refused (the browser would get slow).                                                             |
| Size of a new import | `TARGET_IMPORT_SIZE` in `assets.ts`                             | `4` units                 | A new model is scaled so its longest side is this long, whatever size it came in. Use Scale in the Inspector to change it later. |
| Accepted files       | `importGlbFile` in `apps/web/src/assets/loadModel.ts`           | `.glb` only               | Other formats (glTF with separate files, OBJ) are later steps.                                                                   |
| Thumbnail size       | `THUMBNAIL_SIZE_PX` in `apps/web/src/assets/thumbnail.ts`       | `128` px                  | Size of the picture drawn for each asset (shown at 48 px).                                                                       |
| Thumbnail angle      | `THUMBNAIL_VIEW_DIRECTION` in `thumbnail.ts`                    | `[1, 0.75, 1.2]`          | Which side and how high the camera looks from when the picture is drawn.                                                         |
| Preview opacity      | `PREVIEW_OPACITY` in `AssetPreview.tsx`                         | `0.4`                     | How solid the see-through preview looks while dragging an asset over the 3D view (1 = solid, 0 = invisible).                     |
| Furthest drop        | `groundHit` `maxDistance` in `packages/shared/src/placement.ts` | `200` units               | A drop on the ground further away than this (looking along the horizon) is placed at the middle instead.                         |
| Note length          | `ASSET_NOTE_MAX_LENGTH` in `packages/shared/src/scene.ts`       | `500` characters          | Longest source / licence note on an imported file (Assets panel).                                                                |
| Where it appears     | `createModelNode` in `packages/shared/src/sceneOps.ts`          | the middle, on the ground | The model's origin is the middle of its bottom face (`modelOffset`), at position 0, 0, 0.                                        |

## Reset buttons (the starting values)

Every value you can change in the Inspector has a reset button (the circular arrow) that puts it back to its starting value. It is greyed out when the value is already there, and for locked objects. Each is one undo step.

| Value                                                  | Starting value comes from                                        | Our value                         |
| ------------------------------------------------------ | ---------------------------------------------------------------- | --------------------------------- |
| Position, Rotation, Scale (each row has its own reset) | `IDENTITY_TRANSFORM` in `packages/shared/src/inspectorValues.ts` | `0, 0, 0` / `0, 0, 0` / `1, 1, 1` |
| Colour                                                 | `DEFAULT_COLOR` in `packages/shared/src/scene.ts`                | `#5cc4e0`                         |
| Roughness, Metalness                                   | `DEFAULT_ROUGHNESS`, `DEFAULT_METALNESS` in `scene.ts`           | `0.6`, `0.1`                      |

Not given a reset button on purpose: the name (free text, no starting value), the Parent list (a choice, not a value), and the panel widths (double-click the panel edge to reset them).

## Materials (roughness and metalness)

| What               | Setting                                                               | Our value | What it does                                                                                                       |
| ------------------ | --------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------ |
| Starting roughness | `DEFAULT_ROUGHNESS` in `packages/shared/src/scene.ts`                 | `0.6`     | How rough new objects are (0 = smooth and shiny, 1 = matte like chalk). Scenes saved without the value use it too. |
| Starting metalness | `DEFAULT_METALNESS` in `scene.ts`                                     | `0.1`     | How metal new objects look (0 = plastic or wood, 1 = bare metal).                                                  |
| Slider step        | `step` on the range input in `MaterialSlider` (`InspectorFields.tsx`) | `0.01`    | How fine the slider is; also the step of the arrow keys on it.                                                     |

Each slider has a small reset button that puts it back to the starting value above (greyed out when it is already there).

Metal needs something to reflect. Until the environment step adds reflections, high metalness looks dark rather than shiny.

## Surface and shading (glow, opacity, sides, shadows)

All of these live in each object's `material` section (`materialSchema` in `packages/shared/src/scene.ts`) and have a reset button in the Inspector's "Surface" section.

| What                   | Setting                                    | Our value                                               | What it does                                                                                                                                     |
| ---------------------- | ------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Starting glow colour   | `DEFAULT_EMISSIVE_COLOR` in `scene.ts`     | `#000000`                                               | Black = no glow. Pick another colour and the object glows with it.                                                                               |
| Starting glow strength | `DEFAULT_EMISSIVE_INTENSITY` in `scene.ts` | `1`                                                     | Multiplies the glow colour. Only matters once the glow colour is not black.                                                                      |
| Strongest glow         | `MAX_EMISSIVE_INTENSITY` in `scene.ts`     | `5`                                                     | The right end of the Glow slider.                                                                                                                |
| Starting opacity       | `DEFAULT_OPACITY` in `scene.ts`            | `1`                                                     | 1 = solid, 0 = invisible, in between = see-through. A see-through object stops hiding what is behind it from the depth buffer (no `depthWrite`). |
| Starting switches      | `DEFAULT_MATERIAL` in `scene.ts`           | cast on, receive on, double-sided off, flat shading off | A new plane starts double-sided (`createNode` in `sceneOps.ts`).                                                                                 |
| Built-in sun sharpness | `SHADOW_MAP_SIZE` in `Viewport.tsx`        | `2048`                                                  | Pixels of the shadow picture per side. Higher is sharper and slower.                                                                             |
| Shadow area            | `SHADOW_AREA` in `Viewport.tsx`            | `15` units                                              | Objects further than this from the middle get no shadow (the light sees a square this wide).                                                     |
| Shadow darkness        | `SHADOW_OPACITY` in `Viewport.tsx`         | `0.35`                                                  | How dark shadows are on the ground, 0 to 1.                                                                                                      |
| Ground size            | `GROUND_SIZE` in `Viewport.tsx`            | `200` units                                             | The invisible floor that catches shadows.                                                                                                        |

Not here yet: Reflection strength (needs the environment step) and the angle limit for smooth shading.

## Lights

Lights are objects you add from the Add menu (Directional, Point, Spot). Their starting values and limits live in `packages/shared/src/lights.ts`; each value has a reset button in the Inspector's "Light" section that goes back to the starting value of that kind.

| What                 | Setting                                                    | Our value                                                            | What it does                                                                                                                                                                                     |
| -------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Starting strength    | `DEFAULT_LIGHTS` in `lights.ts`                            | directional `1.5`, point `40`, spot `80`                             | How strong a new light is. Bulbs and torches fade with distance, so they need far bigger numbers than sunlight.                                                                                  |
| Strongest strength   | `MAX_LIGHT_INTENSITY` in `lights.ts`                       | `10` / `300` / `600`                                                 | The right end of the Strength slider, per kind.                                                                                                                                                  |
| Starting cone        | `DEFAULT_LIGHTS.spot` in `lights.ts`                       | angle `40` degrees, softness `0.3`                                   | Half the width of a spot light's beam, and how soft its edge is.                                                                                                                                 |
| Starting range       | `DEFAULT_LIGHTS` in `lights.ts`                            | `0` (no limit)                                                       | How far a point or spot light reaches. 0 means it fades out naturally and never stops.                                                                                                           |
| Shadows on at start  | `DEFAULT_LIGHTS` in `lights.ts`                            | directional on, spot on, point off                                   | A point light needs six shadow pictures, so it starts without shadows.                                                                                                                           |
| Where new lights go  | `LIGHT_POSITIONS` in `lights.ts`                           | sun `[4, 6, 3]`, bulb `[0, 3, 0]`, torch `[0, 4, 2]`                 | New lights are aimed at the middle of the scene (`aimRotation`).                                                                                                                                 |
| Longest range slider | `MAX_RANGE` in `LightSection.tsx`                          | `100` units                                                          | The right end of the Range slider.                                                                                                                                                               |
| Shadow quality       | `SHADOW_QUALITY` in `LightObject.tsx`                      | sun `2048` / spot `2048` / point `1024` px; softness `3` / `3` / `2` | Per kind: sharpness (pixels per side), `bias` and `normalBias` (cure stripes on a surface that shadows itself; too big and shadows float away from objects) and `radius` (how soft the edge is). |
| Sun shadow area      | `SUN_SHADOW_AREA`, `SUN_DISTANCE` in `LightObject.tsx`     | `15` units, `30` units                                               | A directional light shadows objects within 15 units of the middle of the scene, however its marker is moved (the shadow picture is taken from 30 units behind the middle).                       |
| Shadow reach         | `SHADOW_NEAR`, `SHADOW_FAR_UNLIMITED` in `LightObject.tsx` | `0.3`, `80` units                                                    | How close and how far a point or spot light draws shadows (its Range, if set, is used instead of the far number).                                                                                |
| Marker size          | `MARKER_RADIUS`, `GUIDE_LENGTH` in `LightObject.tsx`       | `0.18`, `1.2` units                                                  | The size of the ball that marks a light, and of the arrow (directional) or beam cone (spot).                                                                                                     |

The always-on sun and soft light in `Viewport.tsx` are still there, so a scene is never dark. They become settings in the environment step.

## Scene settings (background, reflections, fog, base lighting)

Shown in the right panel when nothing is selected. The starting values are `environmentSchema` in `packages/shared/src/scene.ts` (the defaults of each field); every value has a reset button back to them.

| What                | Setting (in `environmentSchema`)              | Our value                       | What it does                                                                                                      |
| ------------------- | --------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Background          | `backgroundMode`, `backgroundColor`           | colour `#14191d`                | A flat colour, or "Sky" (a gradient from top, through the horizon, to the ground).                                |
| Sky colours         | `skyTop`, `skyHorizon`, `skyGround`           | `#3f6fb5`, `#bcd6ea`, `#3a3f45` | The three colours of the sky. The reflections can use the same sky.                                               |
| Reflections         | `reflections`                                 | `studio`                        | What shiny surfaces reflect: off, a generated studio room (no download), or the sky.                              |
| Reflection strength | `reflectionStrength` (scene)                  | `0.6`                           | How strong the reflected light is. Each object also has its own Reflect slider in Surface, which multiplies this. |
| Fog                 | `fogEnabled`, `fogColor`, `fogNear`, `fogFar` | off, `#14191d`, `10`, `60`      | Things fade into the fog colour between the near and far distance (in units from the camera).                     |
| Ambient light       | `ambientIntensity`                            | `0.6`                           | The soft light that comes from everywhere.                                                                        |
| Built-in sun        | `sunEnabled`, `sunIntensity`                  | on, `1.6`                       | The always-on sun. It stops casting shadows once the scene has a light of its own.                                |
| Sun direction       | `sunAzimuth`, `sunElevation`                  | `51`, `51` degrees              | Compass direction and height of the sun. `51`, `51` is where the old fixed sun stood.                             |
| Object reflection   | `MAX_REFLECTION_STRENGTH` in `scene.ts`       | `3`                             | The right end of an object's Reflect slider (default 1).                                                          |
| Studio softness     | `STUDIO_BLUR` in `SceneEnvironment.tsx`       | `0.04`                          | How blurred the studio reflections are (0 sharp, 1 very soft).                                                    |
| Sky picture size    | `SKY_PICTURE_SIZE` in `SceneEnvironment.tsx`  | `8 x 256` pixels                | The strip the sky gradient is drawn on. It is smooth, so a thin strip is enough.                                  |
| Sun distance        | `SUN_DISTANCE` in `environment.ts`            | `12` units                      | How far from the middle the built-in sun stands (only its direction matters for the light).                       |

## Shape: segments and modifiers (bend, twist, taper)

In the Inspector's "Shape" section for the built-in shapes. Each value has its own reset button. The maths is in `packages/shared/src/modifiers.ts`.

| What                   | Setting                                                                        | Our value                        | What it does                                                                                                                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Segments               | `segments` (default `1`), `MAX_SEGMENTS` in `scene.ts`                         | `1`, up to `32`                  | How many pieces a straight side of a shape is cut into. More pieces let a bend or twist curve smoothly; too many slows the editor. Not used by a sphere.                                                                                                |
| Most modifiers         | `MAX_MODIFIERS` in `scene.ts`                                                  | `8`                              | How long an object's list of modifiers can be.                                                                                                                                                                                                          |
| Bend starting angle    | `createModifier` in `modifiers.ts`                                             | `45` degrees, range `-360..360`  | How far the shape curves from end to end. Negative bends the other way.                                                                                                                                                                                 |
| Twist starting angle   | `createModifier` in `modifiers.ts`                                             | `90` degrees, range `-720..720`  | How far the far end is turned compared with the near end (the middle stays). Follows the right-hand rule about the axis, like rotation.                                                                                                                 |
| Taper starting amount  | `createModifier` in `modifiers.ts`                                             | `0.5`, range `-1..1`             | How much thinner the far end gets: 0 no change, 1 a point, below 0 wider.                                                                                                                                                                               |
| Starting axis          | `createModifier` in `modifiers.ts`                                             | `y` (up)                         | The direction of the shape the modifier works along. Bend curves towards the next direction (x, y, z, x, ...).                                                                                                                                          |
| Stretch factor         | `createModifier` in `modifiers.ts`, `MIN_STRETCH`, `MAX_STRETCH` in `scene.ts` | `1.5`, range `0.1..5`            | How much longer (above 1) or shorter (below 1) the shape gets along the axis. "Keep volume" makes the other two directions thinner as it gets longer.                                                                                                   |
| Noise strength         | `createModifier` in `modifiers.ts`                                             | `0.1`, range `0..1`              | How far points are pushed, as a fraction of the size of the shape.                                                                                                                                                                                      |
| Noise scale            | `createModifier` in `modifiers.ts`                                             | `2`, range `0.1..10`             | How many bumps fit across the shape. Higher is finer and busier.                                                                                                                                                                                        |
| Noise seed             | `createModifier` in `modifiers.ts`                                             | `1`, range `0..9999`             | A different number gives a different, repeatable pattern.                                                                                                                                                                                               |
| Mirror axis and offset | `createModifier` in `modifiers.ts`, `MAX_MIRROR_OFFSET` in `scene.ts`          | `x`, offset `0.5`, range `-3..3` | Which direction the flipped copy goes, and where the mirror plane stands: this many shape-lengths from the object's origin. 0 = through the origin (a centred shape lands on itself); 0.5 = at the side of a centred shape, so the copy sits beside it. |
| Array count, spacing   | `createModifier`, `MAX_ARRAY_COUNT`, `MAX_ARRAY_SPACING` in `scene.ts`         | `3`, `1.2`; up to `20`, `5`      | How many copies in a row (the original included) and the gap, as a multiple of the shape's length (1 = touching, 0 = on top of each other).                                                                                                             |
| Most points            | `MAX_DEFORMED_POINTS` in `modifiers.ts`                                        | `400000`                         | Mirror and array are skipped if they would make a shape with more points than this (keeps the editor from freezing).                                                                                                                                    |
| Round shape detail     | `ROUND_SEGMENTS` in `apps/web/src/components/viewport/shapeGeometry.ts`        | `32`                             | Pieces around a sphere, cylinder and cone (they are not controlled by Segments).                                                                                                                                                                        |

## Saving and opening scene files

Details of the file: `docs/editor/SCENE-FILE-FORMAT.md`.

| What           | Setting                                                      | Our value                    | What it does                                                            |
| -------------- | ------------------------------------------------------------ | ---------------------------- | ----------------------------------------------------------------------- |
| Largest file   | `MAX_SCENE_FILE_BYTES` in `packages/shared/src/sceneFile.ts` | `250 MB`                     | A bigger file is refused before it is read into memory.                 |
| File extension | `SCENE_FILE_EXTENSION` in `sceneFile.ts`                     | `.sceneroom`                 | What Save writes and what Open and drag-and-drop look for.              |
| File name      | `sceneFileName` in `sceneFile.ts`                            | `scene-YYYY-MM-DD.sceneroom` | The name Save suggests (from today's date).                             |
| Save shortcut  | `useEditorShortcuts.ts`                                      | Ctrl or Cmd + S              | Saves the scene as a file (instead of the browser saving the web page). |
| Format version | `SCENE_FILE_VERSION` in `sceneFile.ts`                       | `1`                          | Raised only when the layout of the file changes.                        |

## Exporting a GLB

| What            | Setting                                             | Our value              | What it does                                                                                                       |
| --------------- | --------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| File name       | `glbFileName` in `apps/web/src/export/exportGlb.ts` | `scene-YYYY-MM-DD.glb` | The name the download suggests.                                                                                    |
| Transform style | `trs` in `sceneToGlb`                               | `true`                 | Each object is written with position, rotation and scale (easier to read in other programs) instead of one matrix. |
| Hidden objects  | `onlyVisible` in `sceneToGlb`                       | `true`                 | Hidden objects are left out. Set to `false` to export them too.                                                    |
| Light decay     | `buildObject` in `export/buildExportScene.ts`       | `2`                    | How fast point and spot lights fade with distance (the physical value, as in the editor).                          |

## Editable meshes

| What                | Setting                                                | Our value         | What it does                                                                                   |
| ------------------- | ------------------------------------------------------ | ----------------- | ---------------------------------------------------------------------------------------------- |
| Most points         | `MAX_MESH_POINTS` in `packages/shared/src/meshData.ts` | `1,000,000`       | A mesh with more points is refused when made and when opened (keeps the editor from freezing). |
| Most triangles      | `MAX_MESH_TRIANGLES` in `meshData.ts`                  | `1,000,000`       | The same for triangles.                                                                        |
| Mesh format version | `MESH_FORMAT_VERSION` in `meshData.ts`                 | `1`               | Raised only when the stored layout changes.                                                    |
| Name of a new mesh  | `bakeNodeToMesh` in `apps/web/src/mesh/bakeMesh.ts`    | the object's name | A mesh made with Apply or Convert is named after the object.                                   |

## Edit mode (points)

| What                                 | Setting                                                                     | Our value                  | What it does                                                                                                                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enter and leave                      | `useEditorShortcuts.ts`                                                     | Tab; Escape leaves         | Tab enters edit mode for the one selected shape or mesh (a shape is turned into a mesh first); Tab or Escape leaves. Tab does this only when no button or panel control has focus; otherwise it moves the focus. |
| Selection mode                       | `selectModeForKey` in `useEditorShortcuts.ts`, `MODES` in `EditModeBar.tsx` | 1 points, 2 edges, 3 faces | What a click picks. The mode is kept between edit sessions.                                                                                                                                                      |
| Loop of an edge                      | `selectEdgeAt` in `MeshEditor.tsx`                                          | Alt + click (edge mode)    | Selects the whole loop through the edge. The Loop and Ring buttons do it for the selected edges.                                                                                                                 |
| Squares from triangles (by the list) | `LISTED_QUAD_MAX_ANGLE_DEGREES` in `packages/shared/src/topology.ts`        | `80` degrees               | Two triangles in a row that share an edge are one square unless they fold more than this. High on purpose, so squares survive moving points.                                                                     |
| Squares from triangles (by shape)    | `QUAD_MAX_ANGLE_DEGREES` in `packages/shared/src/topology.ts`               | `30` degrees               | For triangles that are not in a row: they join into one quad if flat within this and the shared edge is the longer diagonal.                                                                                     |
| Select all points                    | `useEditorShortcuts.ts`                                                     | A                          | Selects every point of the mesh being edited.                                                                                                                                                                    |
| Add to the selection                 | `selectionAfterClick` in `packages/shared/src/meshEdit.ts`                  | Shift + click              | Adds a point, or takes it out if it was already selected.                                                                                                                                                        |
| Box select                           | `BoxSelectController.tsx`                                                   | Ctrl or Cmd + drag         | Selects the points inside the box (Shift adds to the selection).                                                                                                                                                 |
| Click distance                       | `PICK_DISTANCE_PX` in `MeshEditor.tsx`                                      | `12` px                    | How close the pointer must be to a point (or, in edge mode, to an edge) for a click to pick it.                                                                                                                  |
| Click or drag                        | `CLICK_MOVE_LIMIT_PX` in `MeshEditor.tsx`                                   | `4` px                     | A press that moves less than this is a click; more is a camera drag.                                                                                                                                             |
| Dot size                             | `POINT_SIZE_PX` in `apps/web/src/meshEdit/editOverlay.ts`                   | `8` px                     | Size of the dot on every point.                                                                                                                                                                                  |
| Dot colours                          | `POINT_COLOR`, `SELECTED_COLOR` in `editOverlay.ts`                         | light blue, amber          | A point, and a selected point (the same amber as a selected object).                                                                                                                                             |
| Wire lines                           | `WIRE_OPACITY` in `editOverlay.ts`                                          | `0.35`                     | How strongly the edges are drawn over the mesh (0 not at all, 1 solid).                                                                                                                                          |
| Move, turn, scale                    | `W`, `E`, `R` (as for objects)                                              | W / E / R                  | Switch the handle on the selected points between moving, turning and scaling them (around the middle of the selection).                                                                                          |
| Select a face                        | `selectFaceAt` in `MeshEditor.tsx`                                          | Alt + click                | Selects the whole flat face under the pointer (Shift adds). Ready for Extrude.                                                                                                                                   |
| Flat face angle                      | `FLAT_FACE_ANGLE_DEGREES` in `packages/shared/src/meshEdit.ts`              | `1` degree                 | Triangles whose directions differ by less than this count as one flat face for Alt + click.                                                                                                                      |
| Extrude                              | Shift + E, or the Extrude button                                            | -                          | Copies the selected faces, pushes them out and joins them with walls. The new face is selected, so you can drag it further or extrude again.                                                                     |
| Extrude distance                     | `EXTRUDE_FRACTION` in `meshEdit.ts`                                         | `0.25`                     | How far a new extrusion pushes out, as a fraction of the biggest side of the selected faces.                                                                                                                     |
| Delete                               | Delete or Backspace, or the Delete button                                   | -                          | Deletes the selected points and every face that uses them (in edit mode these keys never delete the object).                                                                                                     |
| Same-spot tolerance                  | `weldGroups` `tolerance` in `meshEdit.ts`                                   | `0.0001` units             | Points closer than this count as one spot: they are selected and moved together, so a surface never tears.                                                                                                       |
| Snapping                             | `SNAP.translate` in `snapSettings.ts`                                       | `0.5` units                | When snapping is on (X, or hold Shift), moving points snaps to steps of this size, like moving objects.                                                                                                          |

## Plants (trees, pines, bushes)

Added from the Add menu's "Plants" tab. All the numbers are in `plantSchema` (`packages/shared/src/scene.ts`) and the three kinds are in `PLANT_PRESETS` (`packages/shared/src/plant.ts`). Every slider in the Inspector has a reset button (to the value of a tree).

| What            | Setting (`plantSchema`)                       | Tree / Pine / Bush                                    | What it does                                                                                         |
| --------------- | --------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Seed            | `seed` `0..99999`                             | random per plant                                      | A different number grows a different but similar plant. The same numbers always give the same plant. |
| Height          | `height` `0.2..30`                            | `3` / `5` / `0.9`                                     | How tall the trunk is, in units.                                                                     |
| Trunk thickness | `trunkRadius` `0.005..2`                      | `0.12` / `0.1` / `0.05`                               | Radius at the bottom.                                                                                |
| Taper           | `taper` `0..0.95`                             | `0.7` / `0.85` / `0.5`                                | How much thinner a branch is at its tip.                                                             |
| Crookedness     | `crookedness` `0..1`                          | `0.25` / `0.08` / `0.4`                               | How much the trunk and branches wander from straight.                                                |
| Levels          | `levels` `0..3`                               | `2` / `1` / `2`                                       | Generations of branches (0 = a bare trunk). Each level multiplies the work, so 3 is heavy.           |
| Branches        | `branches` `1..10`                            | `5` / `10` / `6`                                      | How many branches grow from each branch.                                                             |
| Branch angle    | `branchAngle` `5..90`                         | `40` / `75` / `50` degrees                            | Angle from the branch it grows from (small = up, large = sideways).                                  |
| Branch length   | `branchLength` `0.15..0.95`                   | `0.6` / `0.28` / `0.75`                               | Length compared with the parent.                                                                     |
| Branch start    | `branchStart` `0..0.9`                        | `0.35` / `0.15` / `0.05`                              | Where along the parent branches can start (0 = the very bottom).                                     |
| Droop           | `droop` `-1..1`                               | `0` / `0.55` / `-0.1`                                 | Branches hang down (above 0) or reach up (below 0).                                                  |
| Leaf style      | `leafStyle`                                   | lumps / lumps / lumps                                 | "Lumps" are small faceted blobs (low-poly), "Cards" are flat crossed leaves.                         |
| Leaf density    | `leafDensity` `0..1`                          | `0.7` / `0.9` / `1`                                   | How many leaves (0 = none).                                                                          |
| Leaf size       | `leafSize` `0.03..3`                          | `0.35` / `0.45` / `0.3`                               | Size of each lump or card.                                                                           |
| Leaf colour     | `leafColor`                                   | `#4f9a3d` / `#2f6b3c` / `#5aa845`                     | The trunk takes the object's own colour (`#7a5230` / `#5e4026` / `#6b4a2b`, in `PLANT_PRESET_INFO`). |
| Sides           | `sides` `3..12`                               | `6`                                                   | Sides of each branch (more is rounder and heavier).                                                  |
| Rings           | `rings` `2..10`                               | `4`                                                   | Pieces along each branch (more is smoother and heavier).                                             |
| Forest copies   | `FOREST_DEFAULTS` in `PlantSection.tsx`       | `12` copies, radius `6`, space `1.5`, size mix `0.25` | The starting numbers of the Scatter copies controls (not saved).                                     |
| Golden angle    | `GOLDEN_ANGLE` in `growBranches` (`plant.ts`) | `2.4` radians                                         | How branches are spread round their parent so they do not line up.                                   |

| Randomise amount | `varyPlant` `amount` in `plant.ts` | `0.25` | How far each press moves the numbers: sizes are multiplied by a factor between 0.8 and 1.25 (x or divided by 1.25), other numbers shift by that fraction of a typical range. Every press varies the plant you started from (`createPlantRandomiser`), so it never drifts. Levels, sides, rings, leaf style and colours are never changed. |
| Saved plants | `MAX_CUSTOM_PLANTS`, `CUSTOM_PLANT_NAME_MAX_LENGTH` in `plant.ts` | `24`, `40` characters | How many plants "Save as my plant" keeps (the oldest are dropped) and the longest name. |
| Where they are kept | `PLANT_LIBRARY_KEY` in `store/plantLibraryStore.ts` | `sceneroom.plants.v1` | The browser storage key for the saved plants. |

A default tree is about 3,200 triangles and takes 2 ms to grow; the largest the sliders allow is about 312,000 triangles and 28 ms.

## Characters (people and NPCs)

Added from the Add menu's "People" tab. The numbers are in `characterSchema` (`packages/shared/src/scene.ts`), the kinds in `CHARACTER_PRESETS` and the poses in `POSE_PRESETS` (`packages/shared/src/character.ts`). Every slider has a reset button.

| What                | Setting (`characterSchema`)                             | Person / Child / Stocky / Tall                        | What it does                                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Height              | `height` `0.3..3`                                       | `1.7` / `1.1` / `1.75` / `1.95`                       | How tall the character is, in units. Everything else scales with it.                                                                                                                                               |
| Build               | `build` `0..1`                                          | `0.4` / `0.3` / `0.95` / `0.05`                       | Slim (0) to stocky (1): shoulder, hip, limb and body thickness.                                                                                                                                                    |
| Head size           | `headSize` `0.6..1.6`                                   | `1` / `1.35` / `1.05` / `0.95`                        | How big the head is compared with the body (a child's is bigger).                                                                                                                                                  |
| Leg length          | `legRatio` `0.35..0.6`                                  | `0.47` / `0.42` / `0.45` / `0.5`                      | The legs as a fraction of the height.                                                                                                                                                                              |
| Arm length          | `armScale` `0.7..1.3`                                   | `1` / `0.95` / `1.05` / `1.1`                         | The arms compared with normal.                                                                                                                                                                                     |
| Hair                | `hair`                                                  | short / short / bald / long                           | Bald, short (a cap) or long (a cap and hair down the back).                                                                                                                                                        |
| Sleeves, trousers   | `longSleeves`, `longPants`                              | off, on                                               | Whether the forearms and shins are covered (shirt and trouser colour) or bare (skin).                                                                                                                              |
| Colours             | `skinColor` ... `shoesColor`                            | `#e0ac84`, `#3b2a1e`, `#3d6fb6`, `#3a3f4b`, `#2a2522` | The five colours (the eyes are always dark: `EYE_COLOR`).                                                                                                                                                          |
| Stand on the ground | `onGround`                                              | on                                                    | Raises or lowers the body so its lowest point is on the ground, whatever the pose.                                                                                                                                 |
| Pose                | `pose` and `BONE_MOTION`                                | rest                                                  | Three angles per bone: swing, out, twist, in degrees, each limited to what that joint can do (a knee bends 0..150 only).                                                                                           |
| Pose buttons        | `POSE_PRESETS`                                          | Stand, T-pose, Wave, Walk, Run, Sit                   | Ready-made poses. A kind button keeps the pose.                                                                                                                                                                    |
| Randomise look      | `randomiseLook` `amount`                                | `0.12`                                                | Colours from natural palettes (`SKIN_TONES` and the others), hair, clothes, and height / head size up to 12% either way and build a little. Every press varies the character you started from, so it never drifts. |
| Crowd defaults      | `CROWD_DEFAULTS` in `CharacterSection.tsx`              | `10` copies, radius `6`, space `1.2`, size mix `0.08` | The starting numbers of the crowd controls (not saved).                                                                                                                                                            |
| Skeleton colour     | `SKELETON_COLOR`, `JOINT_SIZE` in `CharacterObject.tsx` | `#ffd24a`, `0.012` of the height                      | The look of the bones drawn when Show skeleton is on.                                                                                                                                                              |

One character is 18 body parts and about 900 triangles; a crowd of 60 is about 1,100 meshes and 54,000 triangles.

## Locking objects

| What               | Setting                                                                                              | Our value | What it does                                                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lock shortcut      | `useEditorShortcuts.ts`                                                                              | `L`       | Locks the selected objects, or unlocks them if all of them are already locked.                                                                        |
| Lock buttons       | `HierarchyPanel.tsx`, `InspectorPanel.tsx`                                                           | -         | The padlock on a row of the scene list (shown on hover, always shown when locked) and the padlock in the Inspector.                                   |
| What a lock blocks | `isEffectivelyLocked` / `editableIds` in `packages/shared/src/sceneTree.ts`, used by `sceneStore.ts` | -         | Move, rotate, scale, rename, recolour, delete, re-parent, and putting things inside it. Hide, Show, Duplicate and selecting from the list still work. |

## Putting things in order (drag in the scene list)

| What               | Setting                                       | Our value | What it does                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Edge of a row      | `EDGE_ZONE_FRACTION` in `useRowDrag.ts`       | `0.25`    | While dragging, the top quarter of a row means "just before it", the bottom quarter "just after it" (on an open parent: as its first child, right under it), and the middle "inside it". Raise it for bigger edges. |
| Auto-scroll edge   | `AUTO_SCROLL_EDGE_PX` in `useRowDrag.ts`      | `48`      | While dragging, the list scrolls by itself when the pointer is this close (px) to its top or bottom edge.                                                                                                           |
| Auto-scroll speed  | `AUTO_SCROLL_MAX_SPEED_PX` in `useRowDrag.ts` | `18`      | Fastest scroll, in pixels per frame, reached at the very edge (slower the further from the edge).                                                                                                                   |
| Drop line indent   | `DROP_LINE_INSET_PX` in `HierarchyPanel.tsx`  | `22`      | Where the blue line that shows the drop place starts, from the row's left edge.                                                                                                                                     |
| Move up, Move down | `items` in `ContextMenu.tsx`                  | -         | Right-click an object: one place up or down among the objects in the same parent.                                                                                                                                   |

## Parents and children

| What                | Setting                                               | Our value                                    | What it does                                                                                                                                                                           |
| ------------------- | ----------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drag start distance | `DRAG_START_DISTANCE_PX` in `useRowDrag.ts`           | `5`                                          | How far (pixels) the mouse must move on a row before it counts as a drag and not a click.                                                                                              |
| Space between rows  | `py-0.5` on each row's `<li>` in `HierarchyPanel.tsx` | `0.125rem` top and bottom (4px between rows) | The space between rows in the scene list. It is padding that belongs to the row, so dropping in it still counts as dropping on that row. Try `py-px` for tighter or `py-1` for airier. |
| Row indent          | `INDENT_PX` in `HierarchyPanel.tsx`                   | `14`                                         | Space per level of nesting in the scene list.                                                                                                                                          |

## Undo and redo

| What             | Setting                                             | Our value                                    | What it does                                                                         |
| ---------------- | --------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------ |
| Steps remembered | `HISTORY_LIMIT` in `packages/shared/src/history.ts` | `100`                                        | How many changes Undo can go back. Older ones are forgotten.                         |
| Shortcuts        | `useEditorShortcuts.ts`                             | Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z, Ctrl + Y | Undo and redo. Not active while typing in a box, where the browser's own undo works. |

## Inspector fields

Files: `apps/web/src/components/viewport/InspectorFields.tsx` (rows, steps, colours) and `packages/shared/src/inspectorValues.ts` (limits).

| What                 | Setting                                      | Our value                                 | What it does                                                                                                                                                      |
| -------------------- | -------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arrow-key step       | `step` in `ROWS`                             | position `0.1`, rotation `5`, scale `0.1` | How much one Up or Down press changes a value. Shift makes it 10 times bigger.                                                                                    |
| Decimals shown       | `decimals` in `ROWS`                         | position `2`, rotation `1`, scale `2`     | How many digits after the point a field shows.                                                                                                                    |
| Largest typed number | `MAX_ABS_VALUE` in `inspectorValues.ts`      | `100000`                                  | Bigger numbers (positive or negative) are refused.                                                                                                                |
| Reset buttons        | `IDENTITY_TRANSFORM` in `inspectorValues.ts` | position 0, rotation 0, scale 1           | What the reset button of each row (Position, Rotation, Scale) sets that row to. Note the origin is the ground level, so a reset cube sinks halfway into the grid. |
| Quick colours        | `QUICK_COLORS` in `InspectorFields.tsx`      | 7 colours                                 | The round colour buttons under the hex box. Add, remove or change a `{ name, hex }` line.                                                                         |

## The page around the viewport

| What                          | Where                                                 | What to change                                                                                                         |
| ----------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| The "SceneRoom" name and logo | `apps/web/src/components/viewport/TopBar.tsx`         | The name comes from `APP_NAME` in `packages/shared/src/index.ts`. The project name and scene tabs are `SceneTabs.tsx`. |
| The loading message           | `apps/web/src/components/viewport/ViewportLoader.tsx` | The text inside `loading: () => ...`.                                                                                  |
| Tab title and description     | `apps/web/src/app/layout.tsx`                         | The `metadata` object.                                                                                                 |

## Flying the camera (hold right-click, W A S D Q E)

| What                      | Where                                                                          | Our value   | What it does                                                                           |
| ------------------------- | ------------------------------------------------------------------------------ | ----------- | -------------------------------------------------------------------------------------- |
| Slowest and fastest speed | `FLY_MIN_SPEED`, `FLY_MAX_SPEED` in `packages/shared/src/fly.ts`               | 2 and 60    | Units per second.                                                                      |
| Speed per distance        | `FLY_SPEED_PER_DISTANCE` in `fly.ts`                                           | 0.9         | Speed is this times the distance to what is looked at (slow close up, quick far away). |
| Fast key factor           | `FLY_FAST_FACTOR` in `fly.ts`                                                  | 3           | How much faster with Ctrl or Cmd held.                                                 |
| Turn-on-the-spot distance | `LOOK_AROUND_DISTANCE` in `apps/web/src/components/viewport/FlyController.tsx` | 0.05        | While flying, the point the camera turns round is this far in front of it.             |
| The keys                  | `FLY_KEY_CODES` in `fly.ts`                                                    | W A S D Q E | Forward, left, back, right, down, up. Add or change a `KeyX: "direction"` line.        |

## X-ray (edit mode)

| What                    | Where                                                                        | Our value | What it does                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------ |
| X-ray                   | `xray` in `editStore.ts`; Alt + Z                                            | off       | Off: lines, points and picking only on faces the camera can see. On: see through (the old look). |
| Hidden-point test limit | `MAX_POINTS_TO_TEST_FOR_VISIBILITY` in `apps/web/src/meshEdit/visibility.ts` | 4000      | A box with more points than this takes everything inside it (the test would be too slow).        |
| Nearest points tried    | `MAX_CANDIDATES` in `MeshEditor.tsx`                                         | 40        | How many of the points (or edges) nearest the pointer are tested for being hidden.               |

## Extrude settings (edit mode)

| What              | Where                                                                 | Our value   | What it does                                                               |
| ----------------- | --------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| Starting distance | `EXTRUDE_FRACTION` in `packages/shared/src/meshEdit.ts`               | 0.25        | A new extrusion pushes out this fraction of the size of what is extruded.  |
| Divisions range   | `MAX_EXTRUDE_DIVISIONS` in `packages/shared/src/meshEdit.ts`          | 1 to 12     | Most bands an extrusion can be cut into.                                   |
| Scale range       | `MIN_EXTRUDE_SCALE`, `MAX_EXTRUDE_SCALE` in `meshEdit.ts`             | 5% to 400%  | How small or big the new face can be. Not 0: the walls would have no size. |
| Twist range       | `MAX_EXTRUDE_TWIST_DEGREES` in `meshEdit.ts`                          | -360 to 360 | How far the new face can be turned.                                        |
| Distance range    | `MIN_EXTRUDE_DISTANCE`, `MAX_EXTRUDE_DISTANCE` in `editOperations.ts` | 0.01 to 50  | Closest and furthest an extrusion can go.                                  |

## Four views (hold Space)

| What                        | Where                                                          | Our value                      | What it does                                                                                   |
| --------------------------- | -------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------- |
| Hold time                   | `PEEK_SHOW_DELAY_MS` in `packages/shared/src/views.ts`         | 150 ms                         | Space must be held this long for the four views to appear (shorter is a tap and does nothing). |
| First four tiles            | `DEFAULT_PEEK_TILES` in `views.ts`                             | Top, Front, Right, Perspective | What the tiles show at the start (top left, top right, bottom left, bottom right).             |
| Gap between tiles           | `gap` in `peekTileRects` in `views.ts`                         | 8 px                           | The space between and round the tiles.                                                         |
| Room round the object       | `SIDE_VIEW_MARGIN` in `views.ts`                               | 1.25                           | 1 = the object touches the edge of a flat view; bigger = more space round it.                  |
| Smallest framed size        | `SIDE_VIEW_MIN_HALF_SIZE` in `views.ts`                        | 0.25                           | A tiny object (or a point) is framed as if it were this big.                                   |
| Backdrop colour             | `BACKDROP` in `apps/web/src/components/viewport/peekRender.ts` | `0x0e1114`                     | The colour between and behind the tiles.                                                       |
| Which side looks from where | `SIDE_VIEWS` in `views.ts`                                     | see file                       | The direction each side looks from and which way is up on its screen.                          |

## Edge creases

| What                       | Where                                                                      | Our value                   | What it does                                                                |
| -------------------------- | -------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------- |
| Sharp and Soft values      | `CREASE_SHARP`, `CREASE_SOFT` in `apps/web/src/meshEdit/editOperations.ts` | 100% and 50%                | What the Sharp and Soft buttons set.                                        |
| Levels a full crease lasts | `FULL_SHARPNESS_LEVELS` in `packages/shared/src/creases.ts`                | 3 (the most Smooth levels)  | A value of 1 stays sharp through all levels; 0.5 for about one and a half.  |
| Most creases               | `MAX_CREASES` in `creases.ts`                                              | 200 000                     | A mesh with more creases is refused when stored.                            |
| Key                        | `useEditorShortcuts.ts`                                                    | Shift + C                   | Creases the selected edges (sharp).                                         |
| Colours                    | `softCrease`, `sharpCrease` in `apps/web/src/meshEdit/editOverlay.ts`      | pink `0xf3a6cf`, `0xff3d9a` | The colour of creased edges in edit mode (pale for soft, strong for sharp). |

## Smooth (subdivision modifier)

| What        | Where                                                       | Our value | What it does                                                                        |
| ----------- | ----------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------- |
| Most levels | `MAX_SUBDIVIDE_LEVELS` in `packages/shared/src/scene.ts`    | 3         | Each level makes about four times the faces (3 levels = about 64 times).            |
| Point limit | `MAX_DEFORMED_POINTS` in `packages/shared/src/modifiers.ts` | 400 000   | A level that would pass this many points is skipped (shared with Mirror and Array). |

## Thicken (Solidify modifier)

| What                | Where                                                       | Our value | What it does                                                                         |
| ------------------- | ----------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------ |
| Thickest            | `MAX_SOLIDIFY_THICKNESS` in `packages/shared/src/scene.ts`  | 0.5       | The largest thickness, as a share of the shape's size (negative goes the other way). |
| Starting value      | `createModifier` in `packages/shared/src/modifiers.ts`      | 0.1       | The thickness a new Thicken modifier (and its reset button) uses.                    |
| Longest corner push | the `Math.min(2, ...)` in `packages/shared/src/solidify.ts` | 2         | At sharp corners the wall is pushed up to twice as far, to keep it evenly thick.     |

## Inset (edit mode)

| What          | Where                                                              | Our value | What it does                                                                          |
| ------------- | ------------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------- |
| Starting size | `INSET_START_OPTIONS` in `apps/web/src/meshEdit/editOperations.ts` | 75%       | How big the new face is when an inset starts (smaller = a wider border).              |
| Key           | `useEditorShortcuts.ts`                                            | I         | Insets the selected faces.                                                            |
| Depth range   | `MAX_EXTRUDE_DISTANCE` in `editOperations.ts`                      | -50 to 50 | How far the new face can be pushed out (positive) or in (negative); also for Extrude. |

## Loop cut

| What           | Where                                                   | Our value        | What it does                                                                                     |
| -------------- | ------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------ |
| Most cuts      | `MAX_LOOP_CUTS` in `packages/shared/src/loopCut.ts`     | 10               | Most new loops one cut can add.                                                                  |
| Slide limit    | `SLIDE_LIMIT` in `loopCut.ts`                           | 0.9              | How far (as a fraction of the gap) the loops can slide; below 1 so a loop never sits on an edge. |
| Tool key       | `useEditorShortcuts.ts`                                 | C                | Turns the Loop cut tool on and off (Esc cancels).                                                |
| Preview colour | `cutMaterial` in `apps/web/src/meshEdit/editOverlay.ts` | green `0x58e07a` | The colour of the line that shows where a cut would go.                                          |
| Click distance | `PICK_DISTANCE_PX` in `MeshEditor.tsx`                  | 12 px            | How close the pointer must be to an edge to pick it (same as edge mode).                         |

## Bevel

| What          | Where                                                               | Our value | What it does                                                                          |
| ------------- | ------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------- |
| Most segments | `MAX_BEVEL_SEGMENTS` in `packages/shared/src/bevel.ts`              | 8         | Most flat pieces in a bevel's profile (1 is a chamfer, more is rounder).              |
| Longest reach | `MAX_REACH` in `bevel.ts`                                           | 0.45      | A bevel may reach at most this fraction of an edge's length, so two ends never cross. |
| First width   | `BEVEL_START_FRACTION` in `apps/web/src/meshEdit/editOperations.ts` | 0.25      | The width a new bevel starts with, as a fraction of the longest safe width.           |
| Tool key      | `useEditorShortcuts.ts`                                             | B         | Bevels the selected edges.                                                            |

## Zoom to an object (double-click in the scene list, F)

| What                      | Where                                                                     | Our value | What it does                                                                                                |
| ------------------------- | ------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------- |
| How long the glide takes  | `FOCUS_SECONDS` in `apps/web/src/components/viewport/FocusController.tsx` | 0.35 s    | The camera glides to the object this long (smooth at both ends). People with "reduce motion" on get a jump. |
| Room round the object     | `padding` in `framingDistance`, `packages/shared/src/framing.ts`          | 1.3       | 1 = the object just touches the edge of the view; bigger = more space round it.                             |
| Smallest size it zooms to | `minRadius` in `framingDistance`                                          | 0.25      | A tiny object (or a point) is framed as if it were this big, so the camera does not press against it.       |

## Projects and scenes

| What                                    | Where                                                                               | Our value                                                           | What it does                                                                                                                         |
| --------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Most scenes in a project                | `MAX_PROJECT_SCENES` in `packages/shared/src/project.ts`                            | 50                                                                  | "New scene" and "Duplicate" refuse beyond this, with a message.                                                                      |
| Longest scene name                      | `MAX_SCENE_NAME_LENGTH` in `packages/shared/src/project.ts`                         | 60 letters                                                          | Longer names are cut. Also the limit of the rename box.                                                                              |
| Starting project name                   | `DEFAULT_PROJECT_NAME` in `packages/shared/src/project.ts`                          | "Untitled project"                                                  | Shown left of the scene tabs (it cannot be renamed yet).                                                                             |
| What each scene template has            | `createTemplateScene` and `SCENE_TEMPLATE_INFO` in `packages/shared/src/project.ts` | Ground size 12 / 60 / 60 / 120, ground colours, fog for Environment | The starting objects and environment of Blank, Characters, Buildings, Environment and Assembly. Add a template in `SCENE_TEMPLATES`. |
| Most prefabs in a project               | `MAX_PREFABS` in `packages/shared/src/prefab.ts`                                    | 200                                                                 | Make prefab refuses beyond this, with a message.                                                                                     |
| Most objects in a prefab                | `MAX_PREFAB_NODES` in `packages/shared/src/prefab.ts`                               | 5000                                                                | A bigger object (a huge forest) cannot be made a prefab.                                                                             |
| Wait before copies follow a prefab edit | `PREFAB_APPLY_DEBOUNCE_MS` in `apps/web/src/store/prefabEditing.ts`                 | 300 ms                                                              | How long after the last change in a prefab's scene the copies are rebuilt. Lower = snappier but more rebuilds while dragging.        |
| Tab width                               | `max-w-44` in `SceneTabs.tsx`                                                       | 11 rem                                                              | Longer names are shortened with "…" on the tab (the full name shows when you hover).                                                 |

## Project settings

| What                        | Where                      | What to change                                                                                             |
| --------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Dev server port             | `apps/web/package.json`    | The `dev` script is `next dev`, which uses port 3000. Add `-p 3100` to use another port.                   |
| Code style (quotes, widths) | `.prettierrc.json`         | Empty on purpose, so Prettier's defaults apply. Adding options changes how every file is formatted.        |
| Files Prettier skips        | `.prettierignore`          | Add paths you never want formatted.                                                                        |
| Which tasks Turborepo runs  | `turbo.json`               | Task order and what is cached. Change with care: wrong `outputs` can cause stale results.                  |
| What CI checks              | `.github/workflows/ci.yml` | The list of steps GitHub runs on every push.                                                               |
| Node version                | `.node-version`            | The Node version the project uses. Also update the notes in `docs/overview/DECISIONS.md` if you change it. |

## Collab server

In `apps/collab-server/.env` (copy `.env.example`; the real file is never committed). Checked at start by `src/config.ts`.

| What                   | Setting                                                | Default                 | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Port                   | `PORT`                                                 | 1234                    | The port the server listens on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Address                | `HOST`                                                 | 127.0.0.1               | Only this computer can connect. Use `0.0.0.0` to let others on the network in; their web app's address must then also be in `ALLOWED_ORIGINS`, or the connection is refused.                                                                                                                                                                                                                                                                                                                                                                                                          |
| Database file          | `DB_PATH`                                              | `./data/collab.sqlite`  | Where documents are saved (the folder is created; it is git-ignored).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Token secret           | `COLLAB_SECRET`                                        | (none, required)        | Signs the link tokens; at least 32 characters. Changing it cancels every link.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Biggest message        | `MAX_MESSAGE_BYTES`                                    | 1 048 576 (1 MiB)       | A bigger message from a client closes its connection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Biggest document       | `MAX_DOCUMENT_BYTES`                                   | 20 971 520 (20 MiB)     | A document over this is not saved (an error is logged).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Files folder           | `FILES_DIR`                                            | `./data/files`          | Where the big files (models, meshes, pictures) are kept (git-ignored).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Biggest file           | `MAX_FILE_BYTES`                                       | 52 428 800 (50 MiB)     | A bigger upload is refused.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Biggest project        | `MAX_PROJECT_FILE_BYTES`                               | 524 288 000 (500 MiB)   | The most file bytes one project may hold.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Allowed web pages      | `ALLOWED_ORIGINS`                                      | `http://localhost:3000` | Comma separated list of web addresses that may call the file routes **and open a connection**: a connection from any other address, or with none, is refused. Each address exactly as a browser writes it (`https://name.example.com`: lower case, no slash at the end, no path); a wrong one stops the server at start, and so does leaving it out when `DATABASE_URL` is set or `NODE_ENV` is `production`. Add your deployed address, or nobody can connect. Vercel preview addresses (`https://<name>-<hash>.vercel.app`) are not the same address and are refused unless listed. |
| Connections per person | `MAX_CONNECTIONS_PER_USER`                             | 10 (allowed 1 to 100)   | The most connections (a document open in a browser) one signed-in person may hold at once; a browser tab holds one or two. Share-link guests are not counted.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Save delay             | `debounceMs`, `maxDebounceMs` in `src/createServer.ts` | 2 000 ms and 10 000 ms  | Saved this long after the last change, and at the latest this long after the first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Online editing (the browser side)

| What                    | Where                                                                                                     | Our value                                              | What it does                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Go online               | the address: `?collab=` `&token=` `&scene=`                                                               | (not set)                                              | `ws://` or `wss://` address of the collab server, the link token, and (new browsers only) the id of the scene to open.            |
| Write delay             | `delayMs` in `apps/web/src/collab/sceneBinding.ts`                                                        | 50 ms                                                  | Changes within this time are sent together (a drag becomes one message). Lower = smoother for others, more messages.              |
| Collab server for links | `NEXT_PUBLIC_COLLAB_URL` in `apps/web/.env.local` (see `.env.example`), or the box in Share               | `ws://127.0.0.1:1234`                                  | The server the Share box makes links on. "Reset server" in the box goes back to the configured one.                               |
| Link choices            | `EXPIRY_CHOICES` in `apps/web/src/components/viewport/ShareDialog.tsx`                                    | 7 days (chosen first), 1 day, 30 days, until cancelled | The "The link works for" list. The server accepts 1 to 365 days (`MAX_EXPIRY_DAYS` in `apps/collab-server/src/shareRoutes.ts`).   |
| Owner key size          | `OWNER_KEY_MIN`, `OWNER_KEY_MAX` in `apps/collab-server/src/shareRoutes.ts`                               | 32 to 200 characters                                   | The length the server accepts for an owner key (the browser makes 64).                                                            |
| Your name               | the circle in the top bar, or `sceneroom-presence-name` in the browser's local storage                    | "Guest N"                                              | The name others see for you (up to `NAME_MAX_LENGTH` = 30 characters in `presence.ts`). "Reset name" goes back to the guest name. |
| People's colours        | `PRESENCE_COLORS` in `apps/web/src/collab/presence.ts`                                                    | 8 colours                                              | The colours people get, one by their client number.                                                                               |
| Pointer rate and reach  | `CURSOR_EVERY_MS`, `GROUND_REACH`, `CURSOR_GLIDE` in `apps/web/src/components/viewport/PresenceLayer.tsx` | 100 ms, 200 units, 0.35                                | How often your pointer is sent, how far away on the ground it still counts, and how smoothly others' pointers glide.              |
| Most shared selection   | `MAX_SHARED_SELECTION` in `presence.ts`                                                                   | 100                                                    | A bigger selection shares only its first objects.                                                                                 |
| File upload delay       | `delayMs`, `retryMs`, `concurrency` in `apps/web/src/collab/fileUploader.ts`                              | 300 ms, 10 000 ms, 2                                   | Wait after a change before sending files, wait before trying again after a failure, and how many go up at once.                   |
| Download retries        | `DEFAULT_RETRY_DELAYS_MS` in `apps/web/src/collab/onlineAssetStorage.ts`                                  | 0.5, 1, 2, 4, 8, 16 s                                  | How long to keep asking for a file the sender has not uploaded yet, before showing it as missing.                                 |
| Offline copy name       | `sceneroom-collab:<document>` in `collabSession.ts`                                                       | -                                                      | The browser database that keeps a shared scene between visits. Clear it (browser storage) to forget the offline copy.             |
| Test collab server      | `apps/web/e2e/collabSettings.ts`                                                                          | port 1235, test secret                                 | What the browser tests start and talk to. Not a real secret.                                                                      |

## Keeping this file up to date

When a new setting you might want to adjust is added to the project, it goes into this file, with where it lives, our
value and what it does.

## Colour choices

| What            | Setting                                                                       | Our value | What it does                                                                                                           |
| --------------- | ----------------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------- |
| Colour picker   | the swatch left of the hex box (`AppearanceSection` in `InspectorFields.tsx`) | -         | Click it to choose any colour. It uses the browser's own chooser, so it looks different in Chrome, Safari and Firefox. |
| Quick colours   | `QUICK_COLORS` in `InspectorFields.tsx`                                       | 7 colours | The round buttons below the hex box. Add, remove or change a `{ name, hex }` line.                                     |
| Starting colour | `DEFAULT_COLOR` in `packages/shared/src/scene.ts`                             | `#5cc4e0` | What a new object gets, and what the colour reset button goes back to.                                                 |

## Project home screen

| What              | Where                                                                        | Our value  | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------- |
| Most projects     | `MAX_LOCAL_PROJECTS` in `packages/shared/src/projectIndex.ts`                | 100        | The most projects one browser keeps (New and Open file stop at this).        |
| Picture size      | `THUMBNAIL_WIDTH` / `THUMBNAIL_HEIGHT` in `components/viewport/thumbnail.ts` | 480 x 270  | The size of a project's picture on its card.                                 |
| Picture quality   | `THUMBNAIL_QUALITY` in `thumbnail.ts`                                        | 0.7        | JPEG quality (0 to 1) of the picture; lower is smaller.                      |
| Picture rhythm    | `THUMBNAIL_EVERY_MS` in `persistence/startPersistence.ts`                    | 30 000     | At most one new picture this often while editing (also taken when leaving).  |
| Search shows from | `SEARCH_FROM` in `components/home/HomeScreen.tsx`                            | 5 projects | The search box and the sort choice appear once there are this many projects. |

## Fix-up tools (Merge, Weld, Flip, Fill hole, Bridge)

| What       | Where                                                        | Our value | What it does                                                                                |
| ---------- | ------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------- |
| Weld reach | `WELD_FRACTION` in `apps/web/src/meshEdit/editOperations.ts` | 0.001     | Weld joins selected points closer than this share of the mesh's biggest side (0.1 percent). |
| Weld limit | `MAX_WELD_POINTS` in `packages/shared/src/meshTools.ts`      | 200 000   | The most selected points one Weld looks at.                                                 |

## Selection tools and Divide

| What                 | Where                                                             | Our value | What it does                                                                                             |
| -------------------- | ----------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------- |
| Similar direction    | `SIMILAR_NORMAL_DEGREES` in `packages/shared/src/selectionOps.ts` | 8         | Select similar (Faces): faces turned less than this many degrees from a selected face count as the same. |
| Similar length       | `SIMILAR_LENGTH_SHARE` in `selectionOps.ts`                       | 0.05      | Select similar (Edges): edges within this share of the longer length count as the same.                  |
| Most cuts            | `MAX_DIVIDE_CUTS` in `packages/shared/src/divide.ts`              | 10        | The most lines one Divide cuts across a face.                                                            |
| Starting cuts        | `DEFAULT_DIVIDE_CUTS` in `divide.ts`                              | 1         | The cuts a new Divide starts with (and its reset button).                                                |
| Triangle limit       | `MAX_DIVIDED_TRIANGLES` in `divide.ts`                            | 400 000   | Divide refuses when the result would be bigger than this.                                                |
| Grow and shrink keys | `useEditorShortcuts.ts`                                           | ] and [   | Select more and select less.                                                                             |

## Four-view peek

| What           | Where                                                  | Our value                      | What it does                                                                                     |
| -------------- | ------------------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------ |
| Starting tiles | `DEFAULT_PEEK_TILES` in `packages/shared/src/views.ts` | Top, Front, Right, Perspective | The four views before a choice is saved (and when saved text is damaged).                        |
| Saved choices  | `PEEK_TILES_KEY` in `apps/web/src/store/viewStore.ts`  | `sceneroom.peekTiles.v1`       | The browser storage key of the remembered tiles; change the number to forget everyone's choices. |

## UV checker

| What         | Where                                                      | Our value            | What it does                                                             |
| ------------ | ---------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------ |
| Cells        | `CHECKER_CELLS` in `components/viewport/checkerTexture.ts` | 8 by 8               | How many squares the checkerboard has along each side of the 0 to 1 map. |
| Colours      | `LIGHT` and `DARK` in `checkerTexture.ts`                  | `#d9dee3`, `#59636d` | The two colours of the squares.                                          |
| Picture size | `PICTURE_SIZE` in `checkerTexture.ts`                      | 512 px               | The size of the checkerboard picture (sharper squares when bigger).      |

## Seams

| What        | Where                                                 | Our value      | What it does                                              |
| ----------- | ----------------------------------------------------- | -------------- | --------------------------------------------------------- |
| Seam colour | `seamLines` in `apps/web/src/meshEdit/editOverlay.ts` | red `0xf0434a` | The colour of seam lines in edit mode (creases are pink). |
| Most seams  | `MAX_SEAMS` in `packages/shared/src/seams.ts`         | 200 000        | The most seams one mesh may have.                         |

## Unwrap

| What        | Where                                                                  | Our value | What it does                                                                                                                                   |
| ----------- | ---------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Chart angle | `DEFAULT_CHART_ANGLE_DEGREES` in `packages/shared/src/unwrap.ts`       | 66        | Neighbouring faces join one flat piece while they point within this many degrees of the piece's average. Bigger: fewer, more distorted pieces. |
| Margin      | `DEFAULT_UV_MARGIN` in `unwrap.ts`                                     | 0.02      | The empty strip between pieces and round the edge of the 0 to 1 square (a share of its side).                                                  |
| Smooth cuts | `SPLIT_POINT_SMOOTH_DEGREES` in `components/viewport/shapeGeometry.ts` | 40        | Points split by an unwrap share their shading when their surfaces differ by less than this many degrees.                                       |
| UV window   | `SIZE` in `components/viewport/UvWindow.tsx`                           | 232 px    | The size of the map picture.                                                                                                                   |
| UV step     | `SCALE_STEP` in `UvWindow.tsx`                                         | 1.25      | What Bigger multiplies a chosen piece by (Smaller divides by it).                                                                              |
| UV turn     | `QUARTER_TURN` in `UvWindow.tsx`                                       | 90°       | How far Turn left / Turn right turn a chosen piece.                                                                                            |
| UV drag     | `DRAG_THRESHOLD` in `UvWindow.tsx`                                     | 0.004     | A drag shorter than this (a share of the square) counts as a click, so choosing a piece does not nudge it.                                     |

## Unwrap along seams

| What          | Where                                                 | Our value  | What it does                                                                                           |
| ------------- | ----------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------ |
| Largest mesh  | `MAX_LSCM_TRIANGLES` in `packages/shared/src/lscm.ts` | 60 000     | Unwrap along seams refuses a bigger mesh (it solves a large system of equations); Unwrap has no limit. |
| Solver rounds | `MAX_ITERATIONS` and `TOLERANCE` in `lscm.ts`         | 4000, 1e-9 | The solver stops after this many rounds or when the answer stops improving.                            |

## Outline

| What   | Where                                                                                             | Our value | What it does                                |
| ------ | ------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------- |
| Button | `selectOutline` in `apps/web/src/meshEdit/selectionTools.ts`, the Adjust row of `EditModeBar.tsx` | no key    | Selects the edges round the selected faces. |

## End-to-end tests

| What           | Where                                           | Our value                                  | What it does                                                                            |
| -------------- | ----------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------- |
| Browser folder | environment variable `PLAYWRIGHT_BROWSERS_PATH` | a folder of your choice (outside the repo) | Where Playwright keeps its Chromium. Set it before installing and before running tests. |
| Window size    | `viewport` in `apps/web/playwright.config.ts`   | 1440 x 900                                 | The size of the browser window the tests use.                                           |
| Test timeout   | `timeout` in `playwright.config.ts`             | 90 000 ms                                  | The most one test may take (the software 3D renderer is slow).                          |
| Narrow panel   | `@min-[340px]` in `ImportButton.tsx`            | 340 px                                     | The left panel width from which the Import button shows its label.                      |

## Messages over the 3D view

| What              | Where                                                         | Our value | What it does                                                                                                           |
| ----------------- | ------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------- |
| Info message time | `INFO_MESSAGE_SECONDS` in `apps/web/src/store/importStore.ts` | 8 seconds | How long an info message ("Cube is now an editable mesh") stays before it goes by itself. Errors stay until dismissed. |

## Difference-based undo

| Setting         | Where                                                   | Our value | What it does                                                                                              |
| --------------- | ------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| Patch from size | `PATCH_MIN_POINTS` in `assets/meshStorage.ts`           | 20 000    | Meshes with at least this many points are stored as a patch when an edit only moves points.               |
| Longest chain   | `MAX_PATCH_DEPTH` in `assets/meshStorage.ts`            | 16        | After this many patches in a row a whole mesh is stored again, so reading an old step stays quick.        |
| Memory budget   | `CACHED_BIG_POINTS` in `assets/meshStorage.ts`          | 3 000 000 | Points of big meshes kept in memory; the least recently used are forgotten and read again when needed.    |
| Biggest patch   | `MAX_PATCH_SHARE` in `packages/shared/src/meshPatch.ts` | 0.5       | If more than this share of the points moved, a whole mesh is stored instead (it is smaller than a patch). |

## Simplify

| Setting       | Where                                                           | Our value | What it does                                                                                        |
| ------------- | --------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------- |
| Keep          | `SIMPLIFY_KEEP` in `meshEdit/editOperations.ts`                 | 0.5       | The share of triangles one press of Simplify keeps.                                                 |
| Smallest size | `MIN_SIMPLIFIED_TRIANGLES` in `packages/shared/src/simplify.ts` | 4         | Simplify never goes below this many triangles.                                                      |
| Fold limit    | `MIN_NORMAL_DOT` in `simplify.ts`                               | 0.2       | A collapse is refused if it would turn a neighbouring face by more than this (cosine of the angle). |

## Painting

| Setting      | Where                                          | Our value                  | What it does                                                                                                                                                |
| ------------ | ---------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Picture size | `PAINT_TEXTURE_SIZE` in `shared/src/paint.ts`  | 1024                       | Width and height in pixels of the painted picture (bigger is sharper and slower to store).                                                                  |
| Start brush  | `DEFAULT_BRUSH` in `shared/src/paint.ts`       | red, 24, 0.5, 1            | Colour, size (pixels), hardness and strength the brush starts with (each has a reset button).                                                               |
| Size range   | `BRUSH_LIMITS` in `shared/src/paint.ts`        | 1 to 200                   | Smallest and largest brush size.                                                                                                                            |
| Dab spacing  | `STAMP_SPACING` in `shared/src/paint.ts`       | 0.25                       | How far apart the dabs of a stroke are, as a share of the brush size (smaller = smoother).                                                                  |
| Longest join | `MAX_JOIN` in `shared/src/paint.ts`            | 0.25                       | A jump on the map bigger than this share of the picture is not joined by a line.                                                                            |
| Start value  | `LAYER_DEFAULT_VALUE` in `store/paintStore.ts` | roughness 0.1, metalness 1 | The roughness or metalness the brush paints when you choose that layer (far from a normal surface so a first stroke is easy to see; it has a reset button). |

## Baking

| Setting       | Where                                                     | Our value          | What it does                                                                                    |
| ------------- | --------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------- |
| Picture size  | `DEFAULT_BAKE_SIZE`, `BAKE_SIZES` in `store/bakeStore.ts` | 1024 (256 to 2048) | Pixels along each side of the baked picture. Bigger is sharper and slower.                      |
| Cage size     | `DEFAULT_CAGE` in `store/bakeStore.ts`                    | 0.1                | How far above the surface the rays start, as a share of the object's size (reset button).       |
| Smooth angle  | `SMOOTH_ANGLE_DEGREES` in `shared/src/bake.ts`            | 60                 | Faces that turn less than this share a smooth normal; sharper edges stay sharp.                 |
| Edge spread   | `padding` in `startNormalBake` (`shared/src/bake.ts`)     | 4 pixels           | How far the picture is spread past the edge of each map piece.                                  |
| Work per step | `TEXELS_PER_STEP` in `bake/bakeNormal.ts`                 | 20 000             | Pixels baked before the page gets a moment to redraw (smaller = smoother progress bar, slower). |
| Leaf size     | `LEAF_SIZE` in `shared/src/rayMesh.ts`                    | 4                  | Triangles in a leaf of the ray-casting tree.                                                    |

## Projects and members API (`apps/web/src/server/limits.ts`)

| Setting                        | Our value | What it does                                                                                      |
| ------------------------------ | --------- | ------------------------------------------------------------------------------------------------- |
| `MAX_ONLINE_PROJECTS_PER_USER` | 50        | The most online projects one person may own (each costs storage on the collab server).            |
| `MAX_PROJECT_NAME_LENGTH`      | 100       | The longest an online project's name may be, in characters.                                       |
| `MAX_REQUEST_BYTES`            | 4096      | The biggest body the project routes read (they only receive a name or a role); bigger gets a 413. |

## Collab tokens from the web app

| Setting                    | Where                                | Our value | What it does                                                                                                                   |
| -------------------------- | ------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `COLLAB_TOKEN_TTL_SECONDS` | `apps/web/src/server/limits.ts`      | 3600      | How long a token from the web app works. Shorter = a removed member is cut off sooner; the editor asks again at every connect. |
| `REFRESH_MARGIN_SECONDS`   | `apps/web/src/collab/tokenSource.ts` | 60        | How long before it runs out a token used for file requests is replaced.                                                        |

## Invitations, members and disconnecting

| Setting                   | Where                                                 | Our value               | What it does                                                                                                             |
| ------------------------- | ----------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `INVITATION_DEFAULT_DAYS` | `apps/web/src/server/limits.ts`                       | 7                       | How long an invitation link works when no length is given.                                                               |
| `INVITATION_MAX_DAYS`     | `apps/web/src/server/limits.ts`                       | 30                      | The longest an invitation may work.                                                                                      |
| `MAX_PENDING_INVITATIONS` | `apps/web/src/server/limits.ts`                       | 20                      | The most invitations of one project that may be waiting at once.                                                         |
| `DAY_CHOICES`             | `apps/web/src/components/viewport/AccountMembers.tsx` | 1, 7, 30                | The lengths the Share box offers.                                                                                        |
| Members refresh           | `AccountMembers.tsx` (the interval)                   | 10 s                    | How often the open Share box reads the members and invitations again (also when someone connects or leaves).             |
| `ADMIN_MAX_SKEW_SECONDS`  | `packages/link-token/src/adminRequest.ts`             | 60                      | How far a disconnect request's time may be from the collab server's clock.                                               |
| Disconnect time-out       | `apps/web/src/server/collabAdmin.ts` (`TIMEOUT_MS`)   | 3000 ms                 | How long the web app waits for the collab server before giving up (the change is already made).                          |
| `COLLAB_ADMIN_URL`        | `apps/web/.env.local`                                 | `http://127.0.0.1:1234` | Where the web app finds the collab server's internal route. Left out = removed people are cut off at their next connect. |

## Selection locks

| Setting           | Where                                                 | Our value | What it does                                                                                          |
| ----------------- | ----------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------- |
| `HOLD_IDLE_MS`    | `apps/web/src/collab/objectHolds.ts`                  | 30 000    | A hold ends this long after the holder's last activity (a key, a mouse button, the wheel, selecting). |
| Activity throttle | `apps/web/src/collab/startCollab.ts` (`lastActivity`) | 500 ms    | Activity restarts the idle clock at most this often (mouse moves with a button pressed count).        |
| `SAME_MESSAGE_MS` | `apps/web/src/collab/blockedByOthers.ts`              | 1500 ms   | The same "X is working on Y" message is not shown again within this time.                             |
| Tint opacity      | `PresenceLayer.tsx` (`HeldObject`, `opacity`)         | 0.14      | How strong the coloured tint over a held object is.                                                   |

## Free-host deployment (step M9)

| Setting              | Where                                          | Our value | What it does                                                                                                          |
| -------------------- | ---------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------- |
| `SLOW_CONNECTION_MS` | `apps/web/src/collab/slowConnection.ts`        | 8000 ms   | How long the editor tries to connect before it says "Waking the server…".                                             |
| `S3_*` settings      | `apps/collab-server/.env` (see `.env.example`) | not set   | Where the big files go (a bucket). Not set = the folder `FILES_DIR`.                                                  |
| `LINK_SHARING`       | `apps/collab-server/.env`                      | `true`    | `false` switches the share-link routes off (needed on a host whose disk is lost at every restart).                    |
| `totalsCacheMs`      | `apps/collab-server/src/s3FileStore.ts`        | 60 000 ms | How long a project's total file size is remembered before the bucket is listed again (a listing is a billed request). |

## Other people's changes on screen

| Setting    | Where                                | Our value | What it does                                                                                                                    |
| ---------- | ------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GLIDE_MS` | `apps/web/src/collab/remoteGlide.ts` | 250       | How long an object someone else moved takes to glide to its new place. 0 would make it jump; longer looks softer but lags more. |

## Claude Code subagents

| Setting  | Where                 | Our value                                          | What it does                                                          |
| -------- | --------------------- | -------------------------------------------------- | --------------------------------------------------------------------- |
| `model`  | `.claude/agents/*.md` | architect `opus`, reviewer `opus`, tester `sonnet` | Which model the helper runs on. `inherit` uses the main chat's model. |
| `effort` | `.claude/agents/*.md` | architect `high`, reviewer `high`, tester `medium` | How much the model thinks. Higher is slower and uses more.            |
| `tools`  | `.claude/agents/*.md` | see each file                                      | What the helper may use. Leaving the line out gives it all tools.     |

## The login page (2026-12-02)

| Setting                  | Where                                                                  | Our value                            | What it does                                                                                                                              |
| ------------------------ | ---------------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `LOGIN_PAGE`             | `apps/web/.env.local`, Vercel settings                                 | not set (= `on`)                     | `off` stops sending first-time visitors to `/login` (emergency switch; Vercel needs a Redeploy). Wrong values count as `on`.              |
| `sceneroom-guest` cookie | `apps/web/src/auth/guestCookie.ts`                                     | no expiry (until the browser closes) | How long "Continue without an account" is remembered. Add `maxAge` (seconds) to remember it longer.                                       |
| Sign-in providers        | `apps/web/src/auth/providers.ts` and the `*_CLIENT_ID/SECRET` settings | GitHub                               | Which buttons appear: one per registry entry whose two settings are both set.                                                             |
| `trustedProviders`       | `apps/web/src/server/auth.ts`                                          | empty                                | Providers whose emails are trusted without checking, for linking a second sign-in method. Keep empty unless the provider verifies emails. |
| Sign-in session length   | Better Auth default (not set by us)                                    | 7 days, renewed daily                | How long a sign-in lasts. Better Auth's library default, read in its docs; change with `session.expiresIn` in `auth.ts`.                  |
| `MAX_LENGTH`             | `apps/web/src/auth/returnPath.ts`                                      | 512 characters                       | The longest return address accepted after sign-in; longer ones go to the home screen.                                                     |

## Browser tests in GitHub CI (2026-12-03)

| Setting                | Where                                  | Our value          | What it does                                                                   |
| ---------------------- | -------------------------------------- | ------------------ | ------------------------------------------------------------------------------ |
| `timeout-minutes`      | `.github/workflows/ci.yml` (`e2e` job) | 40                 | The browser job is stopped after this long.                                    |
| `E2E_REQUIRE_ACCOUNTS` | `.github/workflows/ci.yml`             | `1` in the CI step | Account tests fail instead of skipping when accounts are off. Not set locally. |

## Voice calls (2026-12-08; read in the code, explained in `docs/backend/VOICE.md`)

| Setting                                                                   | Where                                                       | Our value                                                  | What it does                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VOICE_MAX_PEOPLE`                                                        | `apps/collab-server/.env` (`.env.example`), Render settings | 6 (allowed 2 to 12)                                        | The most people in one call. A mesh has N-1 uploads each, so more is heavier for every browser.                                                                                                                                                                                                           |
| `NEXT_PUBLIC_VOICE_STUN_URLS`                                             | `apps/web/.env.local`, Vercel settings (build time)         | not set (= `stun:stun.cloudflare.com:3478`)                | The STUN servers, comma separated; `off` for none (tests). `turn:` addresses are refused.                                                                                                                                                                                                                 |
| `VOICE_MAX_MESSAGE_BYTES`                                                 | `packages/shared/src/voiceMessages.ts`                      | 16 384 (16 KiB)                                            | The biggest voice message; bigger is dropped. Also caps SDP (12 000 chars) and an address (1 000 chars).                                                                                                                                                                                                  |
| `VOICE_MESSAGE_BUCKET`                                                    | `apps/collab-server/src/voiceRelay.ts`                      | burst 100, 20 a second                                     | How many voice messages one connection may send.                                                                                                                                                                                                                                                          |
| `VOICE_BYTE_BUCKET`                                                       | `apps/collab-server/src/voiceRelay.ts`                      | burst 128 KiB, 16 KiB a second                             | How many bytes of voice messages one connection may send.                                                                                                                                                                                                                                                 |
| `VOICE_MAX_DROPS`                                                         | `apps/collab-server/src/voiceRelay.ts`                      | 200                                                        | After this many dropped messages the voice connection is closed (code 4429).                                                                                                                                                                                                                              |
| `VOICE_MAX_SOCKETS_PER_USER`                                              | `apps/collab-server/src/voiceRelay.ts`                      | 3                                                          | Voice connections one person may hold in one project (a second tab is refused by the call rule anyway).                                                                                                                                                                                                   |
| `VOICE_JOIN_TIMEOUT_MS`                                                   | `apps/collab-server/src/voiceRelay.ts`                      | 10 000                                                     | A voice connection that has not joined within this time is closed.                                                                                                                                                                                                                                        |
| `MEMBER_CACHE_MS`                                                         | `apps/collab-server/src/createServer.ts`                    | 5000                                                       | How long a membership answer is remembered, for file requests and for the check when a connection opens. A removal, a role change or a project deletion through the app is felt at once (the answer is dropped); a change made any other way takes up to this long. Voice joins are always checked fresh. |
| `RESERVATION_MS`                                                          | `apps/collab-server/src/connectionCap.ts`                   | 30 000                                                     | How long a place in a person's connection limit stays reserved when the connection never opens (it failed, or closed during the check). An open connection keeps its place until it closes, however long that takes.                                                                                      |
| `LINK_TIMEOUT_MS`                                                         | `apps/web/src/voice/mesh.ts`                                | 20 000                                                     | The offerer: a link with no connection after this long counts as failed (the other side uses `ANSWERER_WAIT_MS`).                                                                                                                                                                                         |
| `RESTART_WAITS_MS`                                                        | `apps/web/src/voice/mesh.ts`                                | 2000, then 6000                                            | Waits before the two retries of a failed link; then it stops.                                                                                                                                                                                                                                             |
| `ANSWERER_WAIT_MS`                                                        | `apps/web/src/voice/mesh.ts`                                | 20 000 + 2000 + 6000 + 4000 (32 000)                       | How long the answering side waits for the offerer, counted again from each offer, before it marks a link failed. It must be longer than the offerer's slowest gap (a full link timeout plus both restart waits). The code adds the waits up itself, so changing `RESTART_WAITS_MS` keeps it correct.      |
| `MAX_OFFER_REARMS`                                                        | `apps/web/src/voice/mesh.ts`                                | 3 (the first offer and the two restarts)                   | How many offers may start the answering side's wait again; more are ignored, so a peer sending offers forever cannot hold a link on "connecting".                                                                                                                                                         |
| `SPEAKING_ON_DB`, `SPEAKING_OFF_DB`                                       | `apps/web/src/voice/speaking.ts`                            | -45 dB, -55 dB                                             | Loudness that turns the "talking" mark on and off (the gap stops flicker). Lower numbers react to quieter speech.                                                                                                                                                                                         |
| `SPEAKING_START_MS`, `SPEAKING_STOP_MS`                                   | `apps/web/src/voice/speaking.ts`                            | 100, 400                                                   | How long the sound must stay above (below) the line before the mark turns on (off).                                                                                                                                                                                                                       |
| `SPEAKING_POLL_MS`                                                        | `apps/web/src/voice/speaking.ts`                            | 100                                                        | How often the loudness is read.                                                                                                                                                                                                                                                                           |
| `VOICE_NAME_MAX_LENGTH`                                                   | `packages/shared/src/voiceMessages.ts`                      | 30                                                         | The longest name the server accepts in a join; the page cuts names to this length before sending.                                                                                                                                                                                                         |
| `VOICE_JOIN_CHECK_GAP_MS`                                                 | `apps/collab-server/src/voiceRelayTypes.ts`                 | 2000                                                       | A person not yet in the call may cause a membership query at most once in this many ms per connection.                                                                                                                                                                                                    |
| `VOICE_SDP_MAX_LINES`, `VOICE_SDP_MAX_CHARS`, `VOICE_CANDIDATE_MAX_CHARS` | `packages/shared/src/voiceMessages.ts`                      | 200 lines, 12 000, 1 000                                   | The biggest set-up description and network address accepted.                                                                                                                                                                                                                                              |
| Membership query pool                                                     | `apps/collab-server/src/memberLookup.ts`                    | 3 connections, 5 s connect and query timeouts              | How many database connections the membership check may use and how long it waits.                                                                                                                                                                                                                         |
| `MAX_QUEUED_CANDIDATES`                                                   | `apps/web/src/voice/mesh.ts`                                | 50                                                         | Network addresses kept while waiting for the offer or answer; more are dropped.                                                                                                                                                                                                                           |
| `MIC_CONSTRAINTS`                                                         | `apps/web/src/voice/sessionParts.ts`                        | echo cancellation, noise suppression and automatic gain on | What the microphone is asked for; a failure retries once with plain `{ audio: true }`.                                                                                                                                                                                                                    |

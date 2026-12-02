# Learning roadmap: understand every script

The order in which the project is studied, one session at a time. Lesson pages are in [../lessons/](../lessons/README.md).
A ticked box means the script has been taught and understood. The project is still changing, so this list is a snapshot.

## Before every session and every step

1. List the current scripts (tracked and new, uncommitted ones count) and compare with this list. Add new ones to the session they belong to, remove deleted ones, split a session that grew too big.
2. Check what changed since earlier lessons. Mark a changed, already taught script "revisit", say what changed, and update its lesson page.
3. Before writing each step, re-read the scripts it explains in their current state. Never write from memory, older lessons or documents alone. Check again just before handing the lesson over.
4. Each lesson page records the date, branch, commit and whether there were uncommitted changes.

## What each session contains

Story, animated walkthrough, a card per script (what, when, who calls it, how, what breaks without it), technical terms with Unity comparisons, caveats and alternatives, interview questions, and "your turn". We move on when it is clear.

## Sessions (296 scripts)

If an interview comes up, do sessions 18 to 22 right after session 5.

- [ ] Session 0: the big picture ([lesson](../lessons/00-big-picture.html)), waiting for your answers

## Stage 1: startup

### Session 1: What runs when the site opens (9)

- [ ] `apps/web/src/app/page.tsx`
- [ ] `apps/web/src/app/layout.tsx`
- [ ] `apps/web/src/app/p/[projectId]/page.tsx`
- [ ] `apps/web/src/app/invite/[token]/page.tsx`
- [ ] `apps/web/next.config.ts`
- [ ] `apps/web/eslint.config.mjs`
- [ ] `apps/web/vitest.config.ts`
- [ ] `apps/web/playwright.config.ts`
- [ ] `apps/web/src/testHooks.ts`

## Stage 2: scene model (shared)

### Session 2: The scene (8)

- [ ] `packages/shared/src/scene.ts`
- [ ] `packages/shared/src/sceneOps.ts`
- [ ] `packages/shared/src/sceneTree.ts`
- [ ] `packages/shared/src/siblingOrder.ts`
- [ ] `packages/shared/src/reparent.ts`
- [ ] `packages/shared/src/nodeName.ts`
- [ ] `packages/shared/src/color.ts`
- [ ] `packages/shared/src/index.ts`

### Session 3: Changing it (8)

- [ ] `packages/shared/src/history.ts`
- [ ] `packages/shared/src/selection.ts`
- [ ] `packages/shared/src/selectiveUndo.ts`
- [ ] `packages/shared/src/clipboard.ts`
- [ ] `packages/shared/src/hiding.ts`
- [ ] `packages/shared/src/transformTools.ts`
- [ ] `packages/shared/src/placement.ts`
- [ ] `packages/shared/src/inspectorValues.ts`

### Session 4: Projects and files (8)

- [ ] `packages/shared/src/project.ts`
- [ ] `packages/shared/src/projectIndex.ts`
- [ ] `packages/shared/src/projectOverview.ts`
- [ ] `packages/shared/src/prefab.ts`
- [ ] `packages/shared/src/sceneFile.ts`
- [ ] `packages/shared/src/persistence.ts`
- [ ] `packages/shared/src/assets.ts`
- [ ] `packages/shared/src/assetOps.ts`

### Session 5: Viewing and sharing (8)

- [ ] `packages/shared/src/environment.ts`
- [ ] `packages/shared/src/lights.ts`
- [ ] `packages/shared/src/views.ts`
- [ ] `packages/shared/src/fly.ts`
- [ ] `packages/shared/src/framing.ts`
- [ ] `packages/shared/src/screenRect.ts`
- [ ] `packages/shared/src/layout.ts`
- [ ] `packages/shared/src/sceneDoc.ts`

## Stage 3: state and saving

### Session 6: Main stores (5)

- [ ] `apps/web/src/store/sceneStore.ts`
- [ ] `apps/web/src/store/projectStore.ts`
- [ ] `apps/web/src/store/libraryActions.ts`
- [ ] `apps/web/src/store/prefabEditing.ts`
- [ ] `apps/web/src/store/plantLibraryStore.ts`

### Session 7: Small stores (9)

- [ ] `apps/web/src/store/bakeStore.ts`
- [ ] `apps/web/src/store/characterViewStore.ts`
- [ ] `apps/web/src/store/contextMenuStore.ts`
- [ ] `apps/web/src/store/editStore.ts`
- [ ] `apps/web/src/store/importStore.ts`
- [ ] `apps/web/src/store/layoutStore.ts`
- [ ] `apps/web/src/store/paintStore.ts`
- [ ] `apps/web/src/store/persistenceStore.ts`
- [ ] `apps/web/src/store/viewStore.ts`

### Session 8: Saving (9)

- [ ] `apps/web/src/persistence/idb.ts`
- [ ] `apps/web/src/persistence/sceneRepository.ts`
- [ ] `apps/web/src/persistence/projectLibrary.ts`
- [ ] `apps/web/src/persistence/assetStorageIdb.ts`
- [ ] `apps/web/src/persistence/autosave.ts`
- [ ] `apps/web/src/persistence/startPersistence.ts`
- [ ] `apps/web/src/sceneFile/download.ts`
- [ ] `apps/web/src/sceneFile/sceneFileActions.ts`
- [ ] `apps/web/src/home/homeActions.ts`

### Session 9: Import, export, home screen (13)

- [ ] `apps/web/src/assets/assetStorage.ts`
- [ ] `apps/web/src/assets/hash.ts`
- [ ] `apps/web/src/assets/importFile.ts`
- [ ] `apps/web/src/assets/loadModel.ts`
- [ ] `apps/web/src/assets/meshStorage.ts`
- [ ] `apps/web/src/assets/thumbnail.ts`
- [ ] `apps/web/src/export/buildExportScene.ts`
- [ ] `apps/web/src/export/exportGlb.ts`
- [ ] `apps/web/src/components/home/HomeScreen.tsx`
- [ ] `apps/web/src/components/home/ProjectCard.tsx`
- [ ] `apps/web/src/components/home/OnlineProjects.tsx`
- [ ] `apps/web/src/components/home/InviteScreen.tsx`
- [ ] `apps/web/src/components/home/AccountButton.tsx`

## Stage 4: the editor screen

### Session 10: Shell and canvas (11)

- [ ] `apps/web/src/components/viewport/EditorShell.tsx`
- [ ] `apps/web/src/components/viewport/ViewportLoader.tsx`
- [ ] `apps/web/src/components/viewport/Viewport.tsx`
- [ ] `apps/web/src/components/viewport/TopBar.tsx`
- [ ] `apps/web/src/components/viewport/ToolDock.tsx`
- [ ] `apps/web/src/components/viewport/PanelResizer.tsx`
- [ ] `apps/web/src/components/viewport/ProjectNotFound.tsx`
- [ ] `apps/web/src/components/viewport/ProjectDialog.tsx`
- [ ] `apps/web/src/components/viewport/SceneTabs.tsx`
- [ ] `apps/web/src/components/viewport/domIds.ts`
- [ ] `apps/web/src/components/viewport/icons.tsx`

### Session 11: Drawing objects (12)

- [ ] `apps/web/src/components/viewport/SceneNodes.tsx`
- [ ] `apps/web/src/components/viewport/shapeGeometry.ts`
- [ ] `apps/web/src/components/viewport/plantGeometry.ts`
- [ ] `apps/web/src/components/viewport/PlantObject.tsx`
- [ ] `apps/web/src/components/viewport/CharacterObject.tsx`
- [ ] `apps/web/src/components/viewport/ModelObject.tsx`
- [ ] `apps/web/src/components/viewport/LightObject.tsx`
- [ ] `apps/web/src/components/viewport/useShadowCamera.ts`
- [ ] `apps/web/src/components/viewport/SceneEnvironment.tsx`
- [ ] `apps/web/src/components/viewport/environmentTexture.ts`
- [ ] `apps/web/src/components/viewport/SurfaceMaterial.tsx`
- [ ] `apps/web/src/components/viewport/meshRegistry.ts`

### Session 12: Selecting and moving (12)

- [ ] `apps/web/src/components/viewport/Gizmo.tsx`
- [ ] `apps/web/src/components/viewport/SelectionGizmo.tsx`
- [ ] `apps/web/src/components/viewport/MultiSelectionGizmo.tsx`
- [ ] `apps/web/src/components/viewport/gizmoGuard.ts`
- [ ] `apps/web/src/components/viewport/snapSettings.ts`
- [ ] `apps/web/src/components/viewport/selectionStyle.ts`
- [ ] `apps/web/src/components/viewport/selectionBox.ts`
- [ ] `apps/web/src/components/viewport/BoxSelectController.tsx`
- [ ] `apps/web/src/components/viewport/BoxSelectOverlay.tsx`
- [ ] `apps/web/src/components/viewport/boxSelectStore.ts`
- [ ] `apps/web/src/components/viewport/screenBounds.ts`
- [ ] `apps/web/src/components/viewport/worldTransform.ts`

### Session 13: Camera and views (15)

- [ ] `apps/web/src/components/viewport/FlyController.tsx`
- [ ] `apps/web/src/components/viewport/FocusController.tsx`
- [ ] `apps/web/src/components/viewport/CameraModifierSwitch.tsx`
- [ ] `apps/web/src/components/viewport/BigViewController.tsx`
- [ ] `apps/web/src/components/viewport/BigViewSwitch.tsx`
- [ ] `apps/web/src/components/viewport/bigViewCamera.ts`
- [ ] `apps/web/src/components/viewport/ViewSelect.tsx`
- [ ] `apps/web/src/components/viewport/cameraRegistry.ts`
- [ ] `apps/web/src/components/viewport/PeekOverlay.tsx`
- [ ] `apps/web/src/components/viewport/PeekRenderer.tsx`
- [ ] `apps/web/src/components/viewport/peekRender.ts`
- [ ] `apps/web/src/components/viewport/peekPointer.ts`
- [ ] `apps/web/src/components/viewport/usePeekKeys.ts`
- [ ] `apps/web/src/components/viewport/ControlsLegend.tsx`
- [ ] `apps/web/src/components/viewport/flatBackground.ts`

### Session 14: Hierarchy, menus, shortcuts (9)

- [ ] `apps/web/src/components/viewport/HierarchyPanel.tsx`
- [ ] `apps/web/src/components/viewport/useRowDrag.ts`
- [ ] `apps/web/src/components/viewport/reparent.ts`
- [ ] `apps/web/src/components/viewport/ContextMenu.tsx`
- [ ] `apps/web/src/components/viewport/ViewportContextMenuController.tsx`
- [ ] `apps/web/src/components/viewport/AddMenu.tsx`
- [ ] `apps/web/src/components/viewport/clipboardActions.ts`
- [ ] `apps/web/src/components/viewport/useEditorShortcuts.ts`
- [ ] `apps/web/src/components/viewport/PrefabSection.tsx`

### Session 15: Inspector (9)

- [ ] `apps/web/src/components/viewport/InspectorPanel.tsx`
- [ ] `apps/web/src/components/viewport/InspectorFields.tsx`
- [ ] `apps/web/src/components/viewport/NumberField.tsx`
- [ ] `apps/web/src/components/viewport/OperationField.tsx`
- [ ] `apps/web/src/components/viewport/LightSection.tsx`
- [ ] `apps/web/src/components/viewport/EnvironmentPanel.tsx`
- [ ] `apps/web/src/components/viewport/SurfaceSection.tsx`
- [ ] `apps/web/src/components/viewport/checkerTexture.ts`
- [ ] `apps/web/src/components/viewport/checkerView.ts`

### Session 16: Generator and modifier panels (3)

- [ ] `apps/web/src/components/viewport/PlantSection.tsx`
- [ ] `apps/web/src/components/viewport/CharacterSection.tsx`
- [ ] `apps/web/src/components/viewport/ModifiersSection.tsx`

### Session 17: Assets panel (10)

- [ ] `apps/web/src/components/viewport/AssetsPanel.tsx`
- [ ] `apps/web/src/components/viewport/AssetThumbnail.tsx`
- [ ] `apps/web/src/components/viewport/AssetPreview.tsx`
- [ ] `apps/web/src/components/viewport/ThumbnailSource.tsx`
- [ ] `apps/web/src/components/viewport/thumbnail.ts`
- [ ] `apps/web/src/components/viewport/useLibrary.ts`
- [ ] `apps/web/src/components/viewport/assetDrag.ts`
- [ ] `apps/web/src/components/viewport/AssetDropController.tsx`
- [ ] `apps/web/src/components/viewport/ImportButton.tsx`
- [ ] `apps/web/src/components/viewport/ImportBanner.tsx`

## Stage 5: collaboration

### Session 18: Core sync (7)

- [ ] `apps/web/src/collab/collabParams.ts`
- [ ] `apps/web/src/collab/collabController.ts`
- [ ] `apps/web/src/collab/startCollab.ts`
- [ ] `apps/web/src/collab/collabSession.ts`
- [ ] `apps/web/src/collab/sceneBinding.ts`
- [ ] `apps/web/src/collab/collabStore.ts`
- [ ] `apps/web/src/collab/serverAddress.ts`

### Session 19: Other people (11)

- [ ] `apps/web/src/collab/presence.ts`
- [ ] `apps/web/src/collab/activePresence.ts`
- [ ] `apps/web/src/collab/identity.ts`
- [ ] `apps/web/src/collab/editLocks.ts`
- [ ] `apps/web/src/collab/objectHolds.ts`
- [ ] `apps/web/src/collab/blockedByOthers.ts`
- [ ] `apps/web/src/collab/collabHistory.ts`
- [ ] `apps/web/src/collab/slowConnection.ts`
- [ ] `apps/web/src/collab/remoteGlide.ts`
- [ ] `apps/web/src/components/viewport/PresenceBar.tsx`
- [ ] `apps/web/src/components/viewport/PresenceLayer.tsx`

### Session 20: Who may join (13)

- [ ] `apps/web/src/collab/tokenSource.ts`
- [ ] `apps/web/src/collab/accountParams.ts`
- [ ] `apps/web/src/collab/accountClient.ts`
- [ ] `apps/web/src/collab/ownerKey.ts`
- [ ] `apps/web/src/collab/shareClient.ts`
- [ ] `apps/web/src/collab/shareLink.ts`
- [ ] `apps/web/src/collab/savedConnection.ts`
- [ ] `apps/web/src/components/viewport/ShareDialog.tsx`
- [ ] `apps/web/src/components/viewport/AccountOnline.tsx`
- [ ] `apps/web/src/components/viewport/AccountMembers.tsx`
- [ ] `packages/link-token/src/linkToken.ts`
- [ ] `packages/link-token/src/adminRequest.ts`
- [ ] `packages/link-token/src/index.ts`

### Session 21: Collab server core (11)

- [ ] `apps/collab-server/src/main.ts`
- [ ] `apps/collab-server/src/config.ts`
- [ ] `apps/collab-server/src/createServer.ts`
- [ ] `apps/collab-server/src/documentName.ts`
- [ ] `apps/collab-server/src/store.ts`
- [ ] `apps/collab-server/src/postgresStore.ts`
- [ ] `apps/collab-server/src/ownerStore.ts`
- [ ] `apps/collab-server/src/logger.ts`
- [ ] `apps/collab-server/src/healthRoute.ts`
- [ ] `apps/collab-server/src/migrateDocuments.ts`
- [ ] `apps/collab-server/src/testDatabase.ts`

### Session 22: Server routes and files (11)

- [ ] `apps/collab-server/src/adminRoutes.ts`
- [ ] `apps/collab-server/src/shareRoutes.ts`
- [ ] `apps/collab-server/src/makeToken.ts`
- [ ] `apps/collab-server/src/cors.ts`
- [ ] `apps/collab-server/src/fileRoutes.ts`
- [ ] `apps/collab-server/src/fileStore.ts`
- [ ] `apps/collab-server/src/s3FileStore.ts`
- [ ] `apps/collab-server/src/checkFileStore.ts`
- [ ] `apps/web/src/collab/fileClient.ts`
- [ ] `apps/web/src/collab/fileUploader.ts`
- [ ] `apps/web/src/collab/onlineAssetStorage.ts`

## Stage 6: accounts

### Session 23: Database (8)

- [ ] `packages/db/prisma.config.ts`
- [ ] `packages/db/prisma/schema.prisma`
- [ ] `packages/db/scripts/migrate-remote.mjs`
- [ ] `packages/db/src/client.ts`
- [ ] `packages/db/src/index.ts`
- [ ] `packages/db/src/roles.ts`
- [ ] `packages/db/src/seed.ts`
- [ ] `packages/db/src/testSupport.ts`

### Session 24: Server logic (11)

- [ ] `apps/web/src/server/accountsEnv.ts`
- [ ] `apps/web/src/server/auth.ts`
- [ ] `apps/web/src/server/session.ts`
- [ ] `apps/web/src/server/routeHelpers.ts`
- [ ] `apps/web/src/server/limits.ts`
- [ ] `apps/web/src/server/projectSchemas.ts`
- [ ] `apps/web/src/server/projects.ts`
- [ ] `apps/web/src/server/invitations.ts`
- [ ] `apps/web/src/server/collabToken.ts`
- [ ] `apps/web/src/server/collabAdmin.ts`
- [ ] `apps/web/src/auth/authClient.ts`

### Session 25: API routes (11)

- [ ] `apps/web/src/app/api/auth/[...all]/route.ts`
- [ ] `apps/web/src/app/api/me/route.ts`
- [ ] `apps/web/src/app/api/projects/route.ts`
- [ ] `apps/web/src/app/api/projects/[id]/route.ts`
- [ ] `apps/web/src/app/api/projects/[id]/members/route.ts`
- [ ] `apps/web/src/app/api/projects/[id]/members/[userId]/route.ts`
- [ ] `apps/web/src/app/api/projects/[id]/invitations/route.ts`
- [ ] `apps/web/src/app/api/projects/[id]/invitations/[invitationId]/route.ts`
- [ ] `apps/web/src/app/api/projects/[id]/token/route.ts`
- [ ] `apps/web/src/app/api/invitations/preview/route.ts`
- [ ] `apps/web/src/app/api/invitations/accept/route.ts`

## Stage 7: mesh tools

### Session 26: Mesh data (7)

- [ ] `packages/shared/src/meshData.ts`
- [ ] `packages/shared/src/meshPatch.ts`
- [ ] `packages/shared/src/meshOps.ts`
- [ ] `packages/shared/src/topology.ts`
- [ ] `packages/shared/src/testMeshes.ts`
- [ ] `apps/web/src/mesh/bakeMesh.ts`
- [ ] `apps/web/src/meshEdit/geometryTopology.ts`

### Session 27: Edit mode (11)

- [ ] `apps/web/src/meshEdit/startEditing.ts`
- [ ] `apps/web/src/meshEdit/commitMeshEdit.ts`
- [ ] `apps/web/src/meshEdit/liveEdit.ts`
- [ ] `apps/web/src/meshEdit/editOverlay.ts`
- [ ] `apps/web/src/meshEdit/pickEdge.ts`
- [ ] `apps/web/src/meshEdit/projectPoints.ts`
- [ ] `apps/web/src/meshEdit/visibility.ts`
- [ ] `apps/web/src/meshEdit/hideShow.ts`
- [ ] `apps/web/src/meshEdit/surfaceOffset.ts`
- [ ] `apps/web/src/components/viewport/MeshEditor.tsx`
- [ ] `apps/web/src/components/viewport/EditModeBar.tsx`

### Session 28: Edit operations (6)

- [ ] `packages/shared/src/meshEdit.ts`
- [ ] `packages/shared/src/meshTools.ts`
- [ ] `packages/shared/src/selectionOps.ts`
- [ ] `packages/shared/src/creases.ts`
- [ ] `apps/web/src/meshEdit/editOperations.ts`
- [ ] `apps/web/src/meshEdit/selectionTools.ts`

### Session 29: Cuts and extrudes (9)

- [ ] `packages/shared/src/loopCut.ts`
- [ ] `packages/shared/src/bevel.ts`
- [ ] `packages/shared/src/edgeExtrude.ts`
- [ ] `packages/shared/src/divide.ts`
- [ ] `packages/shared/src/subdivide.ts`
- [ ] `apps/web/src/components/viewport/LoopCutPanel.tsx`
- [ ] `apps/web/src/components/viewport/BevelPanel.tsx`
- [ ] `apps/web/src/components/viewport/ExtrudePanel.tsx`
- [ ] `apps/web/src/components/viewport/DividePanel.tsx`

### Session 30: Reshaping (5)

- [ ] `packages/shared/src/modifiers.ts`
- [ ] `packages/shared/src/solidify.ts`
- [ ] `packages/shared/src/simplify.ts`
- [ ] `packages/shared/src/surfaceSnap.ts`
- [ ] `apps/web/src/meshEdit/shrinkwrap.ts`

### Session 31: UVs, painting, baking (13)

- [ ] `packages/shared/src/seams.ts`
- [ ] `packages/shared/src/unwrap.ts`
- [ ] `packages/shared/src/lscm.ts`
- [ ] `packages/shared/src/uvEdit.ts`
- [ ] `packages/shared/src/paint.ts`
- [ ] `packages/shared/src/rayMesh.ts`
- [ ] `packages/shared/src/bake.ts`
- [ ] `apps/web/src/paint/paintSession.ts`
- [ ] `apps/web/src/paint/useMapTexture.ts`
- [ ] `apps/web/src/bake/bakeNormal.ts`
- [ ] `apps/web/src/components/viewport/UvWindow.tsx`
- [ ] `apps/web/src/components/viewport/PaintSection.tsx`
- [ ] `apps/web/src/components/viewport/BakeSection.tsx`

### Session 32: Plants and characters (4)

- [ ] `packages/shared/src/plant.ts`
- [ ] `packages/shared/src/character.ts`
- [ ] `apps/web/src/mesh/bakePlant.ts`
- [ ] `apps/web/src/mesh/bakeCharacter.ts`

## Stage 8: tests, builds, CI, deployment

- [ ] Session 33: test files, the GitHub workflow, package and Turborepo settings, deployment documents

## Stage 9: mock interview

- [ ] Session 34: the whole project

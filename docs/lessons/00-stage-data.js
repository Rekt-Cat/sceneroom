/* What happens in lesson 1, frame by frame. Code lines are shortened copies of the real files (commit b894801). */
const CODE = {
  signin: {
    file: "components/home/AccountButton.tsx · signIn",
    lines: [
      "await authClient.signIn.social({",
      '  provider: "github",',
      "  callbackURL: window.location.pathname,   // where to come back to",
      "});",
    ],
  },
  authsetup: {
    file: "apps/web/src/server/auth.ts · createAuth",
    lines: [
      "betterAuth({",
      "  secret: env.BETTER_AUTH_SECRET,",
      "  database: prismaAdapter(db, ...),",
      "  socialProviders: { github: {",
      "    clientId: env.GITHUB_CLIENT_ID,",
      "    clientSecret: env.GITHUB_CLIENT_SECRET } },",
      "  plugins: [nextCookies()],   // lets the server set the cookie",
      "});",
    ],
  },
  who: {
    file: "apps/web/src/server/session.ts · getCurrentUser",
    lines: [
      "const session = await accounts.auth.api.getSession({ headers: requestHeaders });",
      "if (!session) return null;   // routeHelpers.ts then answers 401 'Sign in first.'",
    ],
  },
  token: {
    file: "apps/web/src/server/collabToken.ts · issueCollabToken",
    lines: [
      "const role = await roleOf(db, projectId, actor.id);",
      'if (!role) return { ok: false, status: 404, error: "No such project." };',
      'const linkRole = collabAccess(role) === "read-write" ? "editor" : "viewer";',
      "const expiresAt = nowSeconds + COLLAB_TOKEN_TTL_SECONDS;   // 3600",
      "const token = createLinkToken({ projectId, role: linkRole, userId: actor.id }, secret, expiresAt);",
    ],
  },
  sign: {
    file: "packages/link-token/src/linkToken.ts · createLinkToken",
    lines: [
      "const body = toBase64Url(JSON.stringify(payload));",
      'const signature = createHmac("sha256", secret).update(body).digest();',
      "return `${body}.${toBase64Url(signature)}`;",
    ],
  },
  provider: {
    file: "apps/web/src/collab/collabSession.ts · createSceneSession",
    lines: [
      "const doc = new Y.Doc();",
      "const offlineCopy = new IndexeddbPersistence(`sceneroom-collab:${name}`, doc);",
      "const provider = new HocuspocusProvider({",
      "  url, name, document: doc,",
      "  token: () => options.token.fresh(),",
      '  onAuthenticated: ({ scope }) => setReadOnly(scope === "readonly"),',
      '  onAuthenticationFailed: () => setStatus("refused", "..."),',
      "});",
    ],
  },
  auth: {
    file: "apps/collab-server/src/createServer.ts · onAuthenticate",
    lines: [
      "const name = parseDocumentName(documentName);",
      "const check = verifyLinkToken(token, options.secret);",
      'if (!check.ok) throw new Error("Not allowed");',
      'if (check.projectId !== name.projectId) throw new Error("Not allowed");',
      'if (check.generation !== options.owners.generation(check.projectId)) throw new Error("Not allowed");',
      'if (check.role === "viewer") connectionConfig.readOnly = true;',
    ],
  },
  load: {
    file: "apps/collab-server/src/createServer.ts · onLoadDocument",
    lines: [
      "const saved = await store.load(documentName);",
      "if (saved) Y.applyUpdate(document, saved);",
    ],
  },
  gizmo: {
    file: "components/viewport/SelectionGizmo.tsx",
    lines: [
      "onMouseUp={() => {",
      "  const { position, rotation, scale } = object;",
      "  setNodeTransform(nodeId, {",
      "    position: [position.x, position.y, position.z], rotation: [...], scale: [...],",
      "  });",
      "}}",
    ],
  },
  store: {
    file: "store/sceneStore.ts · setNodeTransform",
    lines: [
      "if (!node || isEffectivelyLocked(state.scene, id) ||",
      "    transformsEqual(node.transform, transform)) return state;",
      "return {",
      "  scene: setTransforms(state.scene, { [id]: transform }),",
      '  history: record(state, "Transform"),',
      "};",
    ],
  },
  watch: {
    file: "collab/startCollab.ts · the store subscription",
    lines: [
      "useSceneStore.subscribe((state, previous) => {",
      "  if (state.scene !== previous.scene) session?.localChanged(state.scene);",
      "  if (state.scene.assets !== previous.scene.assets) requestUpload();",
      "});",
    ],
  },
  local: {
    file: "collab/sceneBinding.ts · localChanged",
    lines: [
      "local = scene;",
      "if (!known || destroyed || scene === known) return;",
      "if (options.isReadOnly?.()) {",
      "  local = known;",
      "  options.applyRemote(known);   // put it back",
      "  return;",
      "}",
      "if (timer === null) timer = setTimeout(flush, delayMs);   // 50 ms",
    ],
  },
  flush: {
    file: "collab/sceneBinding.ts · flush",
    lines: [
      "if (!known || !local || local === known) return;",
      "applySceneChange(doc, known, local, LOCAL_ORIGIN);",
      "known = local;",
    ],
  },
  write: {
    file: "packages/shared/src/sceneDoc.ts · writeFields",
    lines: [
      "for (const [key, value] of Object.entries(values)) {",
      "  if (before && plainEqual(before[key], value)) continue;   // unchanged: not written",
      "  map.set(key, value);",
      "}",
    ],
  },
  save: {
    file: "apps/collab-server/src/createServer.ts · onStoreDocument",
    lines: [
      "// debounce: 2000, maxDebounce: 10_000",
      "const state = Y.encodeStateAsUpdate(document);",
      "if (state.byteLength > options.maxDocumentBytes) return;   // logged: NOT SAVED",
      "await store.save(documentName, state);",
    ],
  },
  sql: {
    file: "apps/collab-server/src/postgresStore.ts · save",
    lines: [
      'INSERT INTO collab_document (name, state, "updatedAt") VALUES ($1, $2, now())',
      'ON CONFLICT (name) DO UPDATE SET state = EXCLUDED.state, "updatedAt" = now()',
    ],
  },
  pull: {
    file: "collab/sceneBinding.ts · onTransaction and pull",
    lines: [
      "if (transaction.origin === LOCAL_ORIGIN) return;   // our own: stop, no echo",
      "flush();",
      "const { scene, issues } = readSceneFromDoc(doc);   // checked with Zod",
      "const merged = shareUnchanged(local, scene);",
      "known = merged;",
      "if (merged !== local) { local = merged; options.applyRemote(merged); }",
    ],
  },
  apply: {
    file: "collab/startCollab.ts · applyRemote",
    lines: [
      "planGlides(useSceneStore.getState().scene, scene, getMesh);",
      "useSceneStore.getState().applyRemoteScene(scene);   // no undo step",
    ],
  },
  glide: {
    file: "collab/remoteGlide.ts · stepGlides (every frame)",
    lines: [
      "const done = Math.min(1, (now - glide.start) / GLIDE_MS);   // 250 ms",
      "const eased = 1 - (1 - done) ** 3;",
      "object.position.copy(glide.position).lerp(new Vector3(...to.position), eased);",
    ],
  },
  upload: {
    file: "collab/fileUploader.ts · sendOne",
    lines: [
      "const stored = await options.storage.get(id);",
      "if (await options.client.has(id)) return true;      // HEAD: already there",
      "await options.client.upload(id, await options.prepare(id, bytes));   // PUT",
    ],
  },
  download: {
    file: "collab/onlineAssetStorage.ts · fetchWithRetry",
    lines: [
      "// retries after 0.5, 1, 2, 4, 8 and 16 seconds",
      "const bytes = await this.client.download(id);   // throws if the hash does not match",
      "if (bytes) { await this.inner.put(id, bytes); return bytes; }",
    ],
  },
};

const columns = [
  {
    title: "Ayla's browser",
    nodes: [
      ["aStore", "Editor store", "Zustand"],
      ["aBind", "Binding", "sceneBinding.ts"],
      ["aDoc", "Y.Doc + provider", "Yjs"],
      ["aIdb", "Offline copy", "IndexedDB"],
      ["aCookie", "Cookie storage", "kept by the browser"],
    ],
  },
  {
    title: "Online",
    nodes: [
      ["gh", "GitHub", "checks who you are"],
      ["web", "Web app", "Vercel"],
      ["srv", "Collab server", "Render"],
      ["pg", "Postgres", "Neon"],
      ["files", "File storage", "Backblaze B2"],
    ],
  },
  {
    title: "Ben's browser",
    nodes: [
      ["bStore", "Editor store", "Zustand"],
      ["bBind", "Binding", "sceneBinding.ts"],
      ["bDoc", "Y.Doc + provider", "Yjs"],
      ["bIdb", "Offline copy", "IndexedDB"],
    ],
  },
];

/* The picture when both are online and nothing has happened yet */
const online = {
  gh: { "asked about": "nothing" },
  aCookie: { "better-auth.session_token": "stored (7 days)" },
  screenA: { x: 0, color: "grey", badge: "Online", gizmo: true },
  screenB: { x: 0, color: "grey", badge: "Online", gizmo: false },
  aStore: {
    "cube.position": "[0, 0, 0]",
    "cube.color": "grey",
    "undo steps": "0",
  },
  aBind: { "known.position": "[0, 0, 0]", timer: "none" },
  aDoc: {
    "nodes.cube.transform.position": "[0, 0, 0]",
    "nodes.cube.color": "grey",
    socket: "open",
  },
  aIdb: { "saved position": "[0, 0, 0]" },
  web: { "last request": "token, answered" },
  srv: {
    "doc position": "[0, 0, 0]",
    "doc colour": "grey",
    connections: "Ayla, Ben",
    "save timer": "idle",
  },
  pg: { "saved position": "[0, 0, 0]" },
  files: { files: "none" },
  bStore: {
    "cube.position": "[0, 0, 0]",
    "cube.color": "grey",
    "undo steps": "0",
  },
  bBind: { "known.position": "[0, 0, 0]", timer: "none" },
  bDoc: {
    "nodes.cube.transform.position": "[0, 0, 0]",
    "nodes.cube.color": "grey",
    socket: "open",
  },
  bIdb: { "saved position": "[0, 0, 0]" },
};
const before = {
  ...structuredClone(online),
  aCookie: { "better-auth.session_token": "none (signed out)" },
  screenA: { x: 0, color: "grey", badge: "Not connected", gizmo: false },
  aDoc: {
    socket: "closed",
    "nodes.cube.transform.position": "(empty)",
    "nodes.cube.color": "(empty)",
  },
  web: { "last request": "none" },
  srv: { ...online.srv, connections: "Ben" },
};

const moved = "[-2, 0, 0]";
const tokenText = `body (readable, base64url of):
{ "p": "room42",       // project
  "r": "editor",       // role
  "e": 1795687200,     // expires, 1 hour from now
  "u": "ayla-id" }     // who
signature: HMAC-SHA256(body, secret)`;

const signin = [
  {
    title: "Ayla clicks 'Sign in with GitHub'",
    on: ["aCookie", "web"],
    send: ["aCookie", "web", "start sign-in"],
    say: "This happens once, maybe days before the editing. SceneRoom has no passwords of its own: it asks GitHub who you are. The button calls the sign-in library (<span class='term'>Better Auth</span>), which asks our web app for the address of GitHub's approval page.",
    unity: "'Sign in with Google Play' instead of your own password screen.",
    from: "The button is in AccountButton.tsx on the home screen.",
    set: { web: { "last request": "start GitHub sign-in" } },
    code: ["signin", 1, 2, 3],
    data: ["Wanted", "provider: github\ncome back to: /"],
  },
  {
    title: "You approve on github.com",
    on: ["gh"],
    send: ["aCookie", "gh", "go to GitHub"],
    say: "The browser moves to GitHub. You log in there, so <strong>SceneRoom never sees your password</strong>. GitHub asks whether SceneRoom may read your profile and email address.",
    from: "GITHUB_CLIENT_ID tells GitHub which app is asking. It comes from the OAuth app registered on GitHub (docs/dev/SETUP-ACCOUNTS.md).",
    set: {
      gh: { "asked about": "read:user, user:email", answer: "Ayla approved" },
    },
    code: ["authsetup", 4, 5],
    data: [
      "Address (shortened)",
      "https://github.com/login/oauth/authorize\n  ?client_id=...&scope=read:user user:email&state=...",
    ],
  },
  {
    title: "GitHub sends your browser back with a one-time code",
    on: ["gh", "web"],
    send: ["gh", "web", "one-time code (via your browser)"],
    say: "After you approve, GitHub sends your browser back to our site with a <span class='term'>one-time code</span> in the address. The code is not your name and cannot read anything. It only says 'this person approved SceneRoom'. This whole exchange is called <span class='term'>OAuth</span>.",
    unity: "A claim ticket: useless until the right party cashes it in.",
    from: "GitHub makes the code. It reaches our server because the browser opens the return address.",
    set: {
      gh: { code: "issued, works once" },
      web: { "from GitHub": "a one-time code" },
    },
    data: ["Return address", "/api/auth/callback/github?code=...&state=..."],
  },
  {
    title: "The web app swaps the code for an access token",
    on: ["web", "gh"],
    send: ["web", "gh", "code + client secret"],
    say: "Our server sends GitHub the code <strong>together with</strong> the app's ID and <span class='term'>client secret</span>. GitHub checks them and answers with an <span class='term'>access token</span>. The code passed through your browser, where it could be seen; without the secret, which never leaves our server, it is useless.",
    unity:
      "A game server proving its identity with its server API key before redeeming a player's ticket.",
    from: "GITHUB_CLIENT_SECRET is an environment variable that only the web app's server has. The sign-in library makes this request for us.",
    set: {
      gh: { code: "used up" },
      web: { "access token": "received from GitHub" },
    },
    code: ["authsetup", 4, 5, 6],
    data: [
      "Request and answer (shortened)",
      "POST https://github.com/login/oauth/access_token\n  code, client_id, client_secret\n\nanswer: access_token",
    ],
  },
  {
    title: "The web app asks for your profile",
    on: ["web", "gh"],
    send: ["gh", "web", "name, email, picture"],
    say: "Now the server asks GitHub 'who does this access token belong to?'. GitHub answers with your name, picture and email address.",
    unity:
      "Calling the platform's profile API with the session you were given.",
    from: "The library calls api.github.com/user and api.github.com/user/emails, showing the access token.",
    set: { web: { "from GitHub": "name and email of Ayla" } },
    data: [
      "Requests",
      "GET https://api.github.com/user\nGET https://api.github.com/user/emails\n  authorization: Bearer <access token>",
    ],
  },
  {
    title: "The server creates a session",
    on: ["web", "pg"],
    send: ["web", "pg", "new session"],
    say: "A <span class='term'>session</span> is the server's note that 'whoever shows this random text is Ayla'. It is saved in the <code>session</code> table with an expiry date. The first time, rows for the user and the linked GitHub account are made too.",
    unity: "The server keeping a list of logged-in tickets.",
    set: { pg: { user: "ayla", session: "random token, ends in 7 days" } },
    code: ["authsetup", 3],
    data: [
      "Row in the session table",
      "token:     k3Jd... (random)\nuserId:    ayla-id\nexpiresAt: now + 7 days",
    ],
  },
  {
    title: "The server hands the browser a cookie",
    on: ["web", "aCookie"],
    send: ["web", "aCookie", "Set-Cookie"],
    say: "<strong>This is where the sign-in cookie comes from.</strong> The answer carries a <span class='term'>cookie</span> holding that random token plus a signature. The browser stores it for our site. The flags mean: page scripts cannot read it (HttpOnly), it travels only over HTTPS on the live site (Secure), and other sites mostly cannot make the browser send it (SameSite=Lax).",
    unity:
      "Saving a login ticket on the device, except the browser saves and sends it for you.",
    from: "The signature uses BETTER_AUTH_SECRET. Seven days is the library's default; we do not change it.",
    set: { aCookie: { "better-auth.session_token": "stored (7 days)" } },
    code: ["authsetup", 2, 7],
    data: [
      "Header in the answer (live site)",
      "Set-Cookie: __Secure-better-auth.session_token=k3Jd....<signature>;\n  Max-Age=604800; HttpOnly; Secure; SameSite=Lax",
    ],
  },
  {
    title: "From now on the browser sends it by itself",
    on: ["aCookie"],
    say: "On every later request to our site, the browser attaches the cookie automatically. You can see it in the browser's developer tools under Application, then Cookies. Signing out deletes the session row and the cookie.",
    from: "On your own computer (http) the name has no __Secure- in front.",
    data: [
      "A later request",
      "Cookie: __Secure-better-auth.session_token=k3Jd....<signature>",
    ],
  },
];

const connect = [
  {
    title: "The editor asks for a pass",
    on: ["aDoc", "aCookie", "web"],
    send: ["aDoc", "web", "POST /token + cookie"],
    from: "room42 is an example project id. The cookie was stored when Ayla signed in (chapter 0).",
    say: "Before the live connection can open, the editor needs a <span class='term'>token</span>: a one-hour pass for this one project. It asks our web app. The browser adds the sign-in <span class='term'>cookie</span> to that request by itself, so the web app can tell who is asking.",
    unity:
      "Asking your login service for a session ticket before joining a room.",
    set: {
      screenA: { badge: "Connecting" },
      aDoc: { socket: "waiting for token" },
      web: { "last request": "POST /api/projects/room42/token" },
    },
    code: ["provider", 5],
    data: [
      "Request",
      "POST /api/projects/room42/token\nCookie: better-auth.session_token=k3Jd....<signature>",
    ],
  },
  {
    title: "The web app checks who you are and your role",
    on: ["web", "pg"],
    send: ["web", "pg", "session? role?"],
    from: "A role exists because Ayla created the project (owner) or accepted an invitation link (session 24).",
    say: "First it looks the cookie's token up in the <code>session</code> table: that gives the person. No valid session means 401 'Sign in first'. Then it looks up that person's <span class='term'>role</span> in this project. No role means 404 'No such project', so outsiders cannot even learn that it exists.",
    set: { web: { "signed in": "ayla", role: "editor (from database)" } },
    code: ["token", 1, 2, 3],
    data: ["Database answers", "member: ayla\nproject: room42\nrole: editor"],
  },
  {
    title: "The web app signs the token",
    on: ["web"],
    from: "The secret is the environment variable COLLAB_SECRET. The same value is set on the web app and the collab server, which is why one can check what the other signed.",
    say: "It builds a small description (project, role, expiry, user) and adds a <span class='term'>signature</span> made with a secret only the two servers know. The text is readable but cannot be changed without breaking the signature.",
    unity: "A save file with a checksum only the server can produce.",
    set: { web: { token: "signed, 1 hour" } },
    code: ["sign", 1, 2, 3],
    data: ["Inside the token", tokenText],
  },
  {
    title: "The token comes back",
    on: ["web", "aDoc"],
    send: ["web", "aDoc", "token"],
    from: "This is a second, different pass. The cookie proves who you are to the web app; the token tells the collab server what you may do in one project.",
    say: "The editor checks the shape of the answer with Zod and keeps the token. The answer is marked <code>no-store</code> so no cache keeps it.",
    set: { aDoc: { token: "received" } },
    code: ["token", 4, 5],
    data: [
      "Answer",
      '{ "token": "eyJw...Q.Xk3...", "role": "editor", "expiresAt": 1795687200 }',
    ],
  },
  {
    title: "A WebSocket opens",
    on: ["aDoc", "srv"],
    send: ["aDoc", "srv", "connect + token"],
    from: "The collab server is at a different address from the web app, so the sign-in cookie does not go to it. That is why the token exists.",
    say: "The <span class='term'>provider</span> opens a <span class='term'>WebSocket</span> and names the document it wants. One scene is one document.",
    set: { aDoc: { socket: "authenticating" } },
    code: ["provider", 3, 4, 5],
    data: ["Sent", "document: scene:room42:main\ntoken: eyJw...Q.Xk3..."],
  },
  {
    title: "The server checks the pass",
    on: ["srv"],
    say: "Five checks: the document name is valid, the signature is right and not expired, the token is for this project, its link generation is current, and a viewer is made read-only. Any failure refuses the connection.",
    unity:
      "The server validating a join request; the client is never believed.",
    set: { srv: { "checking Ayla": "signature ok, project ok, editor" } },
    code: ["auth", 1, 2, 3, 4, 5, 6],
    data: [
      "Server remembers for this connection",
      '{ projectId: "room42", role: "editor", userId: "ayla-id" }',
    ],
  },
  {
    title: "The server has the document ready",
    on: ["srv", "pg"],
    say: "Ben is already connected, so the document is in the server's memory. Had nobody been connected, the server would first load its saved bytes from Postgres, with the code shown below.",
    set: {
      srv: {
        "doc position": "[0, 0, 0]",
        "doc colour": "grey",
        connections: "Ben, Ayla",
        "checking Ayla": "done",
      },
    },
    code: ["load", 1, 2],
    data: ["Stored row", "name:  scene:room42:main\nstate: <binary Yjs data>"],
  },
  {
    title: "Both sides swap what is missing",
    on: ["srv", "aDoc"],
    send: ["srv", "aDoc", "missing updates"],
    say: "Yjs compares what each side has and sends only the missing parts. Then the binding meets the editor: the document already has a scene, so the editor <strong>takes the shared one</strong>.",
    set: {
      aDoc: {
        socket: "open",
        "nodes.cube.transform.position": "[0, 0, 0]",
        "nodes.cube.color": "grey",
      },
      aBind: { "known.position": "[0, 0, 0]" },
      screenA: { badge: "Online", gizmo: true },
    },
    data: [
      "Sync (done by the Yjs and Hocuspocus libraries)",
      "Ayla: here is what I already have\nServer: here is what you are missing",
    ],
  },
];

const drag = [
  {
    title: "Ayla presses on the red arrow",
    on: ["aStore"],
    say: "The cube is selected, so the <span class='term'>gizmo</span> is on it. Pressing marks the gizmo as in use, so the click is not mistaken for selecting something else.",
    unity: "Grabbing the X handle of the Move tool.",
    data: ["Scene data", "cube.position = [0, 0, 0]"],
  },
  {
    title: "Ayla drags: only the picture moves",
    on: ["aStore"],
    say: "The gizmo moves the <span class='term'>Three.js</span> object directly, many times a second. Watch the cards: <strong>the store has not changed</strong>, so nothing is sent and Ben sees nothing.",
    set: { screenA: { x: -2, dragging: true } },
    data: [
      "While dragging",
      "drawn object:  x goes 0 → -0.4 → -1.1 → -2\nstore:         still [0, 0, 0]\nnetwork:       silent",
    ],
  },
  {
    title: "Ayla lets go",
    on: ["aStore"],
    say: "Only now does the editor read the final position, rotation and scale from the 3D object and call one store action.",
    set: { screenA: { dragging: false } },
    code: ["gizmo", 1, 2, 3, 4],
    data: [
      "Argument to setNodeTransform",
      "position: [-2, 0, 0]\nrotation: [0, 0, 0]\nscale:    [1, 1, 1]",
    ],
  },
  {
    title: "The store accepts one change",
    on: ["aStore"],
    say: "The <span class='term'>store</span> refuses a missing or locked object, and an unchanged transform. Otherwise it makes a <strong>new</strong> scene value and records one undo step.",
    unity: "Undo.RecordObject, then setting the Transform.",
    set: { aStore: { "cube.position": moved, "undo steps": "1" } },
    code: ["store", 1, 2, 4, 5],
    data: [
      "Old and new",
      "old scene  (kept for Undo)\nnew scene  cube.position = [-2, 0, 0]\nother objects: the very same objects as before",
    ],
  },
];

const send = [
  {
    title: "The sync code is told",
    on: ["aStore", "aBind"],
    send: ["aStore", "aBind", "new scene"],
    say: "<code>startCollab</code> <span class='term'>subscribed</span> to the store. A different scene value means something changed.",
    unity: "A listener on OnChanged.",
    code: ["watch", 1, 2],
    data: [
      "Passed on",
      "the whole new scene (in memory only, not over the network)",
    ],
  },
  {
    title: "The binding waits 50 ms",
    on: ["aBind"],
    say: "The <span class='term'>binding</span> remembers the newest scene and starts a short timer. More changes in those 50 ms ride along in the same message.",
    set: { aBind: { timer: "50 ms ▮▮▮▮▮" } },
    code: ["local", 1, 2, 8],
    data: [
      "Binding memory",
      "known: x = 0    (what the document holds)\nlocal: x = -2   (what the editor shows)",
    ],
  },
  {
    title: "The timer fires: compare",
    on: ["aBind"],
    say: "It compares <code>known</code> with <code>local</code>, object by object and field by field.",
    set: { aBind: { timer: "fired" } },
    code: ["flush", 1, 2],
    data: [
      "Difference",
      "node cube\n  transform.position  [0,0,0] → [-2,0,0]   CHANGED\n  transform.rotation  same\n  transform.scale     same\n  color, name, ...    same",
    ],
  },
  {
    title: "One field is written to the Y.Doc",
    on: ["aBind", "aDoc"],
    send: ["aBind", "aDoc", "position only"],
    say: "Only <code>transform.position</code> is set, inside one <span class='term'>transaction</span> labelled with the <span class='term'>origin</span> \"local\". Writing the whole cube would trample a friend's colour change.",
    unity: "Syncing only the dirty variable.",
    set: {
      aDoc: { "nodes.cube.transform.position": moved },
      aBind: { "known.position": moved, timer: "none" },
    },
    code: ["write", 1, 2, 3],
    data: [
      "Transaction",
      'origin: "local"\nnodes.cube.transform.set("position", [-2, 0, 0])',
    ],
  },
  {
    title: "A copy is kept on her computer",
    on: ["aDoc", "aIdb"],
    send: ["aDoc", "aIdb", "update"],
    say: "A library saves the document's changes in <span class='term'>IndexedDB</span>. Closing the tab now would not lose the move.",
    set: { aIdb: { "saved position": moved } },
    code: ["provider", 2],
    data: ["Where", "database: sceneroom-collab:scene:room42:main"],
  },
  {
    title: "The update travels to the server",
    on: ["aDoc", "srv"],
    send: ["aDoc", "srv", "update (bytes)"],
    say: "Yjs describes the change as a small binary <span class='term'>update</span>, and the provider sends it down the socket that is already open.",
    code: ["provider", 3, 4],
    data: [
      "Meaning of the bytes",
      '"client Ayla, change no. N:\n set key position in map nodes.cube.transform\n to [-2, 0, 0]"\n(the real message is binary, not text)',
    ],
  },
  {
    title: "The server applies it",
    on: ["srv"],
    say: "The server's copy of the document now has the new position. It also starts the save timer.",
    set: { srv: { "doc position": moved, "save timer": "2 s ▮▮▮▮" } },
    data: ["Server copy", "nodes.cube.transform.position = [-2, 0, 0]"],
  },
  {
    title: "The server forwards it",
    on: ["srv", "bDoc"],
    send: ["srv", "bDoc", "update (bytes)"],
    say: "Everyone else connected to this scene gets the same update. Ayla is not sent her own change as news.",
    unity: "A relay server broadcasting to the room.",
    set: {
      bDoc: { "nodes.cube.transform.position": moved },
      bIdb: { "saved position": moved },
    },
    data: ["Sent to", "Ben (1 connection)"],
  },
];

const receive = [
  {
    title: "Ben's binding wakes up",
    on: ["bDoc", "bBind"],
    send: ["bDoc", "bBind", "changed!"],
    say: "His <span class='term'>Y.Doc</span> reports a <span class='term'>transaction</span>. The origin is not \"local\", so it is someone else's. This check is what prevents an endless <span class='term'>echo</span>.",
    code: ["pull", 1],
    data: ["Check", 'origin = (the provider)   not "local"  → continue'],
  },
  {
    title: "Read and check the data",
    on: ["bBind"],
    say: "His own waiting changes are written first. Then the whole scene is read from the document and checked with <span class='term'>Zod</span>. Anything invalid is left out and logged.",
    unity: "Never trusting a network packet.",
    code: ["pull", 2, 3],
    data: [
      "Validation",
      "cube: position is 3 numbers  ✓\n      color is a colour      ✓\nissues: none",
    ],
  },
  {
    title: "Reuse what did not change",
    on: ["bBind"],
    say: "Unchanged objects and fields are taken from the old scene, so the 3D view does not rebuild shapes just because something moved.",
    set: { bBind: { "known.position": moved } },
    code: ["pull", 4, 5, 6],
    data: [
      "Merged scene",
      "cube.transform.position   new\ncube.color, modifiers     old objects reused\nall other nodes           old objects reused",
    ],
  },
  {
    title: "Note where the cube is drawn now",
    on: ["bBind", "bStore"],
    send: ["bBind", "bStore", "merged scene"],
    say: "<code>planGlides</code> remembers the drawn position, then <code>applyRemoteScene</code> stores the new scene <strong>without an undo step</strong>, so Ben's Undo never reverses Ayla's move.",
    set: { bStore: { "cube.position": moved, "undo steps": "0" } },
    code: ["apply", 1, 2],
    data: [
      "Glide plan",
      "from: [0, 0, 0]  (drawn now)\nto:   [-2, 0, 0] (scene data)\ntime: 250 ms",
    ],
  },
  {
    title: "The cube glides on Ben's screen",
    on: ["bStore"],
    say: "Each frame the drawn cube moves part of the way: fast first, gently at the end. The data already says -2; only the picture takes a quarter of a second.",
    unity: "Lerp and Slerp toward the networked target in Update.",
    set: { screenB: { x: -2 } },
    code: ["glide", 1, 2, 3],
    data: [
      "Drawn x over time",
      "  0 ms   0.00\n 62 ms  -1.16\n125 ms  -1.75\n187 ms  -1.97\n250 ms  -2.00",
    ],
  },
  {
    title: "Two seconds of quiet: save",
    on: ["srv", "pg"],
    send: ["srv", "pg", "whole document"],
    say: "No changes for 2 seconds (or 10 seconds after the first one), so the server writes the <strong>whole document</strong> to Postgres, replacing the old row in one statement.",
    unity: "Delayed autosave.",
    set: { srv: { "save timer": "saved" }, pg: { "saved position": moved } },
    code: ["save", 1, 2, 4],
    data: [
      "SQL",
      'UPSERT collab_document\n name  = "scene:room42:main"\n state = <all bytes of the document>',
    ],
  },
];

const offline = [
  {
    title: "Ben's train enters a tunnel",
    on: ["bDoc", "srv"],
    say: "His <span class='term'>WebSocket</span> drops. The editor shows Offline, and he can keep working.",
    set: {
      screenB: { badge: "Offline" },
      bDoc: { socket: "closed" },
      srv: { connections: "Ayla" },
    },
    data: ["Status", "offline: changes are kept"],
  },
];
const meet = (extraA, extraB) => [
  {
    title: "Ben is back: a fresh pass",
    on: ["bDoc", "web"],
    send: ["bDoc", "web", "POST /token"],
    say: "Every reconnection asks for a new token, so a person removed in the meantime would be refused here.",
    set: {
      screenB: { badge: "Connecting" },
      bDoc: { socket: "authenticating" },
    },
    code: ["provider", 5],
    data: ["Check", "still a member? yes, editor"],
  },
  {
    title: "Swap only the missing changes",
    on: ["bDoc", "srv", "aDoc"],
    send: ["bDoc", "srv", "my changes"],
    say: "Ben sends what the server lacks and receives what he lacks. Nobody's whole copy overwrites the other.",
    set: {
      screenB: { badge: "Online" },
      bDoc: { socket: "open", ...extraB },
      aDoc: extraA,
      srv: {
        connections: "Ayla, Ben",
        ...(extraA && { "save timer": "2 s ▮▮▮▮" }),
      },
    },
    data: [
      "Exchange",
      "Ben  → server: my changes made in the tunnel\nserver → Ben: Ayla's changes since you left",
    ],
  },
];

const STAGE = {
  columns,
  code: CODE,
  scenarios: [
    {
      name: "1. One move, start to finish",
      about:
        "Ayla opens an online scene that Ben already has open, moves a cube, and it is saved.",
      initial: before,
      chapters: [
        ["0. Sign in (once)", signin],
        ["A. Connect", connect],
        ["B. Drag", drag],
        ["C. Send", send],
        ["D. Receive and save", receive],
      ],
    },
    {
      name: "2. Offline, different fields",
      about:
        "Ben is offline. Ayla moves the cube while Ben paints it red. Both changes must survive.",
      initial: online,
      chapters: [
        [
          "A. Apart",
          [
            ...offline,
            {
              title: "Ayla moves the cube",
              on: ["aStore", "aDoc", "srv"],
              send: ["aDoc", "srv", "position"],
              say: "Her change reaches the server as in situation 1. Ben cannot hear it.",
              set: {
                screenA: { x: -2 },
                aStore: { "cube.position": moved, "undo steps": "1" },
                aBind: { "known.position": moved },
                aDoc: { "nodes.cube.transform.position": moved },
                aIdb: { "saved position": moved },
                srv: { "doc position": moved },
                pg: { "saved position": moved },
              },
              code: ["write", 3],
              data: ["Written", "nodes.cube.transform.position = [-2, 0, 0]"],
            },
            {
              title: "Ben paints it red",
              on: ["bStore", "bBind", "bDoc", "bIdb"],
              send: ["bBind", "bDoc", "color only"],
              say: "His binding writes only <code>color</code>. The update waits in his document and in his offline copy.",
              set: {
                screenB: { color: "red" },
                bStore: { "cube.color": "red", "undo steps": "1" },
                bDoc: { "nodes.cube.color": "red", waiting: "1 change" },
                bIdb: { "saved colour": "red" },
              },
              code: ["write", 2, 3],
              data: ["Written on Ben's side only", 'nodes.cube.color = "red"'],
            },
          ],
        ],
        [
          "B. Back together",
          [
            ...meet(
              { "nodes.cube.color": "red" },
              { "nodes.cube.transform.position": moved, waiting: "none" },
            ),
            {
              title: "Both screens show both changes",
              on: ["aStore", "aBind", "bStore", "bBind", "srv"],
              send: ["srv", "aDoc", "color"],
              say: "Position and colour are different keys, so there is nothing to choose between. Each binding applies the other person's change without an undo step.",
              set: {
                screenA: { color: "red" },
                screenB: { x: -2 },
                aStore: { "cube.color": "red" },
                bStore: { "cube.position": moved },
                bBind: { "known.position": moved },
                srv: { "doc colour": "red" },
                aIdb: { "saved colour": "red" },
                bIdb: { "saved position": moved },
              },
              code: ["pull", 3, 6],
              data: [
                "Result everywhere",
                'position: [-2, 0, 0]\ncolor:    "red"',
              ],
            },
          ],
        ],
      ],
    },
    {
      name: "3. Offline, the same field",
      about:
        "Ben is offline and both move the same cube. Only one position can win.",
      initial: online,
      chapters: [
        [
          "A. Apart",
          [
            ...offline,
            {
              title: "Ayla moves it left",
              on: ["aStore", "aDoc", "srv"],
              send: ["aDoc", "srv", "x = -2"],
              say: "The server takes her position.",
              set: {
                screenA: { x: -2 },
                aStore: { "cube.position": moved },
                aDoc: { "nodes.cube.transform.position": moved },
                srv: { "doc position": moved },
              },
              data: ["Ayla wrote", "position = [-2, 0, 0]"],
            },
            {
              title: "Ben moves it right",
              on: ["bStore", "bDoc", "bIdb"],
              say: "Offline, he sets the same key to something else. Both edits are now 'concurrent': neither person had seen the other's.",
              set: {
                screenB: { x: 2 },
                bStore: { "cube.position": "[2, 0, 0]" },
                bDoc: {
                  "nodes.cube.transform.position": "[2, 0, 0]",
                  waiting: "1 change",
                },
                bIdb: { "saved position": "[2, 0, 0]" },
              },
              data: ["Ben wrote", "position = [2, 0, 0]"],
            },
          ],
        ],
        [
          "B. One winner",
          [
            ...meet(undefined, { waiting: "none" }),
            {
              title: "Yjs picks one, the same everywhere",
              on: ["aDoc", "srv", "bDoc"],
              send: ["srv", "bDoc", "winner"],
              say: "Yjs keeps <strong>one</strong> of the two values by an internal rule based on client numbers, not on who moved last. This example shows Ayla's winning; it could have been Ben's. What is guaranteed is that all copies agree.",
              set: {
                screenB: { x: -2 },
                bStore: { "cube.position": moved },
                bBind: { "known.position": moved },
                bDoc: { "nodes.cube.transform.position": moved },
                bIdb: { "saved position": moved },
              },
              data: [
                "Result (example)",
                "everyone: [-2, 0, 0]\nBen's [2, 0, 0] is replaced, not averaged",
              ],
            },
          ],
        ],
      ],
    },
    {
      name: "4. A viewer tries to move it",
      about: "Ben joined with view-only rights.",
      initial: {
        ...structuredClone(online),
        screenB: { x: 0, color: "grey", badge: "Viewer (online)", gizmo: true },
        bDoc: { ...online.bDoc, access: "read-only" },
      },
      chapters: [
        [
          "A. Blocked twice",
          [
            {
              title: "The server marked him read-only",
              on: ["srv"],
              say: "At connection time his token said viewer, so the server set the connection to read-only. This is the check that cannot be bypassed.",
              set: { srv: { "Ben's connection": "read-only" } },
              code: ["auth", 6],
              data: ["Token", '"r": "viewer"'],
            },
            {
              title: "A change happens in his editor",
              on: ["bStore"],
              say: "Suppose something changes the scene in his browser anyway.",
              set: {
                screenB: { x: 2 },
                bStore: { "cube.position": "[2, 0, 0]" },
              },
              data: ["Local only", "position = [2, 0, 0]"],
            },
            {
              title: "The binding puts it back",
              on: ["bBind", "bStore"],
              send: ["bBind", "bStore", "known scene"],
              say: "Because the connection is read-only, nothing is written. The editor is given the shared scene again.",
              set: {
                screenB: { x: 0 },
                bStore: { "cube.position": "[0, 0, 0]" },
              },
              code: ["local", 3, 4, 5, 6],
              data: ["Sent to the server", "nothing"],
            },
          ],
        ],
      ],
    },
    {
      name: "5. The pass is refused",
      about: "Ayla's token is expired, tampered with, or for another project.",
      initial: before,
      chapters: [
        [
          "A. Refused",
          [
            {
              title: "She connects with a bad token",
              on: ["aDoc", "srv"],
              send: ["aDoc", "srv", "bad token"],
              say: "The provider sends a token as usual.",
              set: { aDoc: { socket: "authenticating" } },
              code: ["provider", 5],
              data: ["Example", '"e" is in the past'],
            },
            {
              title: "The server rejects it",
              on: ["srv"],
              say: "The check fails, a warning is logged with the reason, and the server answers only 'Not allowed'.",
              set: {
                srv: {
                  log: "refused scene:room42:main: expired",
                  connections: "Ben",
                },
              },
              code: ["auth", 2, 3],
              data: ["verifyLinkToken", '{ ok: false, reason: "expired" }'],
            },
            {
              title: "The editor says so",
              on: ["aDoc"],
              send: ["srv", "aDoc", "Not allowed"],
              say: "The badge shows it was refused, with a message. Her local copy is untouched and no shared data was received.",
              set: {
                screenA: { badge: "Refused" },
                aDoc: { socket: "closed" },
              },
              code: ["provider", 7],
              data: [
                "Message",
                "The server did not accept this connection. A link may be wrong or expired, or you may not be a member of the project.",
              ],
            },
          ],
        ],
      ],
    },
    {
      name: "6. A big file",
      about:
        "Ayla's cube gets a new mesh, which is too big to put in the document.",
      initial: online,
      chapters: [
        [
          "A. Upload",
          [
            {
              title: "A new mesh is stored locally",
              on: ["aStore", "aIdb"],
              send: ["aStore", "aIdb", "mesh bytes"],
              say: "The file is named by its <span class='term'>hash</span>. The scene holds only that name.",
              set: {
                aIdb: { "mesh file": "9f2c…" },
                aStore: { "cube.assetId": "9f2c…" },
              },
              data: [
                "File id",
                "SHA-256 of the bytes (shown shortened: 9f2c…)",
              ],
            },
            {
              title: "The scene change goes the usual way",
              on: ["aDoc", "srv", "bDoc"],
              send: ["aDoc", "srv", "assetId"],
              say: "The small change (the new file name) reaches Ben quickly. The bytes have not arrived yet.",
              set: {
                aDoc: { "nodes.cube.assetId": "9f2c…" },
                bDoc: { "nodes.cube.assetId": "9f2c…" },
              },
              code: ["watch", 2, 3],
              data: ["In the document", 'assetId: "9f2c…"'],
            },
            {
              title: "Ask, then upload",
              on: ["aIdb", "srv", "files"],
              send: ["srv", "files", "PUT 9f2c…"],
              say: "300 ms after the request, the uploader asks whether the server has the file (HEAD). If not, it sends it (PUT). The server checks that the bytes match the name before keeping them.",
              set: { files: { files: "9f2c…" } },
              code: ["upload", 1, 2, 3],
              data: [
                "HTTP",
                "HEAD /files/room42/9f2c…  → 404\nPUT  /files/room42/9f2c…  → accepted",
              ],
            },
          ],
        ],
        [
          "B. Download",
          [
            {
              title: "Ben's editor needs the file",
              on: ["bStore", "bIdb"],
              say: "His view asks its storage for the file and does not find it. The object keeps its old shape on screen meanwhile.",
              set: { bStore: { "cube.assetId": "9f2c…", shown: "old shape" } },
              code: ["download", 1],
              data: ["Own storage", "9f2c… not found"],
            },
            {
              title: "Download and verify",
              on: ["files", "srv", "bIdb"],
              send: ["files", "bIdb", "mesh bytes"],
              say: "It downloads through the collab server, retrying with growing pauses if the file is not there yet. The bytes are hashed; a mismatch is thrown away. Then it is kept locally and drawn.",
              set: {
                bIdb: { "mesh file": "9f2c…" },
                bStore: { shown: "new mesh" },
              },
              code: ["download", 2, 3],
              data: ["Check", "sha256(downloaded bytes) == 9f2c…  ✓"],
            },
          ],
        ],
      ],
    },
  ],
};
